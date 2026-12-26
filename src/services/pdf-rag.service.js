const crypto = require("crypto");
const { PDFParse } = require("pdf-parse");

// Strictly less than 1 MB (1,048,576 bytes)
const ONE_MB_BYTES = 1024 * 1024;
const MAX_PDF_BYTES = ONE_MB_BYTES - 1;
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 180;
const MAX_CHUNKS_PER_DOC = 400;

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "could",
  "did", "do", "does", "for", "from", "had", "has", "have", "how", "i",
  "in", "into", "is", "it", "its", "may", "me", "my", "no", "not", "of",
  "on", "or", "our", "should", "so", "than", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "to", "us", "was", "we", "were",
  "what", "when", "where", "which", "who", "whom", "why", "will", "with",
  "would", "you", "your",
]);

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const sha256Hex = (buffer) =>
  crypto.createHash("sha256").update(buffer).digest("hex");

const validatePdfBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw createHttpError(400, "Uploaded PDF file is empty.");
  }

  if (buffer.length >= ONE_MB_BYTES) {
    throw createHttpError(413, "PDF file must be strictly less than 1 MB.");
  }

  // Per PDF spec, %PDF- header typically starts at byte 0 (allow leading bytes up to 1024)
  const headerSlice = buffer.subarray(0, Math.min(buffer.length, 1024)).toString("latin1");
  if (!headerSlice.includes("%PDF-")) {
    throw createHttpError(400, "Invalid file content. Please upload a valid PDF document.");
  }
};

const sanitizeFilename = (rawName) => {
  const base = String(rawName || "document.pdf")
    .replace(/[\r\n\0/\\]+/g, "_")
    .replace(/^\.+/, "")
    .trim();

  if (!base) return "document.pdf";
  const withExt = base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
  return withExt.slice(0, 255);
};

const normalizePageText = (text) =>
  String(text || "")
    .replace(/\0/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const extractPdfPages = async (buffer) => {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const rawPages = Array.isArray(result.pages) ? result.pages : [];

    const pages = rawPages
      .map((page, index) => ({
        pageNumber: typeof page.num === "number" ? page.num : index + 1,
        text: normalizePageText(page.text),
      }))
      .filter((page) => page.text.length > 0);

    if (pages.length === 0) {
      throw createHttpError(
        400,
        "This PDF contains no extractable text (it may be a scanned image). Please upload a text-based PDF."
      );
    }

    const totalPages =
      typeof result.total === "number" && result.total > 0
        ? result.total
        : pages[pages.length - 1].pageNumber;

    const charCount = pages.reduce((sum, page) => sum + page.text.length, 0);

    return { pages, pageCount: totalPages, charCount };
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    const name = error?.name || "";
    const msg = String(error?.message || "");
    if (name === "PasswordException" || /password/i.test(msg)) {
      throw createHttpError(
        400,
        "Password-protected PDFs are not supported. Please upload an unlocked PDF."
      );
    }
    if (
      name === "InvalidPDFException" ||
      name === "FormatError" ||
      /invalid pdf|format error/i.test(msg)
    ) {
      throw createHttpError(400, "Could not parse this PDF file. Please verify it is not corrupted.");
    }

    throw createHttpError(400, "Failed to extract text from the uploaded PDF.");
  } finally {
    await parser.destroy().catch(() => {});
  }
};

// Build a single normalized string while tracking page boundaries per character offset
const buildDocumentStream = (pages) => {
  const segments = [];
  let cursor = 0;

  for (let i = 0; i < pages.length; i += 1) {
    if (i > 0) {
      cursor += 2; // "\n\n" separator between pages
    }
    const start = cursor;
    const text = pages[i].text;
    const end = start + text.length;
    segments.push({ pageNumber: pages[i].pageNumber, start, end });
    cursor = end;
  }

  return {
    fullText: pages.map((p) => p.text).join("\n\n"),
    segments,
  };
};

const resolvePageRange = (segments, start, end) => {
  let pageStart = segments[0].pageNumber;
  let pageEnd = segments[0].pageNumber;
  let foundStart = false;

  for (const seg of segments) {
    if (seg.end > start && seg.start < end) {
      if (!foundStart) {
        pageStart = seg.pageNumber;
        foundStart = true;
      }
      pageEnd = seg.pageNumber;
    }
  }

  return { pageStart, pageEnd };
};

const findSplitPoint = (text, start, targetEnd) => {
  if (targetEnd >= text.length) return text.length;
  const minEnd = start + Math.floor(CHUNK_SIZE * 0.55);

  const paragraphBreak = text.lastIndexOf("\n\n", targetEnd);
  if (paragraphBreak >= minEnd) return paragraphBreak;

  const lineBreak = text.lastIndexOf("\n", targetEnd);
  if (lineBreak >= minEnd) return lineBreak;

  const sentenceBreak = Math.max(
    text.lastIndexOf(". ", targetEnd),
    text.lastIndexOf("? ", targetEnd),
    text.lastIndexOf("! ", targetEnd)
  );
  if (sentenceBreak >= minEnd) return sentenceBreak + 1;

  const wordBreak = text.lastIndexOf(" ", targetEnd);
  if (wordBreak >= minEnd) return wordBreak;

  return targetEnd;
};

const chunkPages = (pages) => {
  const { fullText, segments } = buildDocumentStream(pages);
  if (!fullText) return [];

  const chunks = [];
  let start = 0;

  while (start < fullText.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    const rawEnd = Math.min(start + CHUNK_SIZE, fullText.length);
    const end = findSplitPoint(fullText, start, rawEnd);
    const content = fullText.slice(start, end).trim();

    if (content.length > 0) {
      const { pageStart, pageEnd } = resolvePageRange(segments, start, end);
      chunks.push({
        chunkIndex: chunks.length,
        pageStart,
        pageEnd,
        content,
      });
    }

    if (end >= fullText.length) break;

    const nextStart = Math.max(end - CHUNK_OVERLAP, start + 1);
    start = nextStart;
    while (start < fullText.length && /\s/.test(fullText[start])) {
      start += 1;
    }
  }

  return chunks;
};

const tokenize = (text) => {
  const words = String(text || "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]{2,}/gu);

  if (!words) return [];
  const filtered = words.filter((w) => !STOPWORDS.has(w));
  return filtered.length > 0 ? filtered : words;
};

const computeBm25Scores = (query, chunks) => {
  const queryTerms = Array.from(new Set(tokenize(query)));
  if (queryTerms.length === 0 || chunks.length === 0) {
    return chunks.map(() => 0);
  }

  const docs = chunks.map((chunk) => tokenize(chunk.content));
  const avgDocLen =
    docs.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(docs.length, 1);

  const docFreq = new Map();
  for (const term of queryTerms) {
    let count = 0;
    for (const tokens of docs) {
      if (tokens.includes(term)) count += 1;
    }
    docFreq.set(term, count);
  }

  const k1 = 1.5;
  const b = 0.75;
  const N = docs.length;

  return docs.map((tokens) => {
    if (tokens.length === 0) return 0;

    const termFreq = new Map();
    for (const token of tokens) {
      termFreq.set(token, (termFreq.get(token) || 0) + 1);
    }

    let score = 0;
    for (const term of queryTerms) {
      const tf = termFreq.get(term) || 0;
      if (tf === 0) continue;
      const df = docFreq.get(term) || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const denom = tf + k1 * (1 - b + b * (tokens.length / Math.max(avgDocLen, 1)));
      score += idf * ((tf * (k1 + 1)) / denom);
    }
    return score;
  });
};

const cosineSimilarity = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

const rankChunks = ({ query, chunks, queryEmbedding = null, topK = 5 }) => {
  if (chunks.length === 0) {
    return { ranked: [], mode: "bm25" };
  }

  const bm25Scores = computeBm25Scores(query, chunks);
  const maxBm25 = Math.max(...bm25Scores, 0);

  const canUseVector =
    Array.isArray(queryEmbedding) &&
    queryEmbedding.length > 0 &&
    chunks.every(
      (chunk) =>
        Array.isArray(chunk.embedding) && chunk.embedding.length === queryEmbedding.length
    );

  const scored = chunks.map((chunk, idx) => {
    const bm25Norm = maxBm25 > 0 ? bm25Scores[idx] / maxBm25 : 0;

    if (canUseVector) {
      const cosine = Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding));
      const hybridScore = 0.75 * cosine + 0.25 * bm25Norm;
      return { chunk, score: hybridScore, rawBm25: bm25Scores[idx], cosine };
    }

    return { chunk, score: bm25Norm, rawBm25: bm25Scores[idx], cosine: 0 };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.chunk.chunkIndex - b.chunk.chunkIndex;
  });

  if (canUseVector) {
    return {
      ranked: scored.slice(0, topK),
      mode: "hybrid",
    };
  }

  const positive = scored.filter((item) => item.rawBm25 > 0);
  const selected = (positive.length > 0 ? positive : scored).slice(0, topK);

  return {
    ranked: selected,
    mode: "bm25",
  };
};

module.exports = {
  ONE_MB_BYTES,
  MAX_PDF_BYTES,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_CHUNKS_PER_DOC,
  sha256Hex,
  validatePdfBuffer,
  sanitizeFilename,
  extractPdfPages,
  chunkPages,
  cosineSimilarity,
  rankChunks,
};
