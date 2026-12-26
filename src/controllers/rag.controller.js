const mongoose = require("mongoose");
const RagDocument = require("../models/rag-document.model");
const RagChunk = require("../models/rag-chunk.model");
const {
  MAX_PDF_BYTES,
  sha256Hex,
  validatePdfBuffer,
  sanitizeFilename,
  extractPdfPages,
  chunkPages,
  rankChunks,
} = require("../services/pdf-rag.service");
const {
  getLlmStatus,
  embedTexts,
  generateGroundedAnswer,
} = require("../services/llm.service");

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/octet-stream",
]);

const formatDocMeta = (doc) => ({
  id: String(doc._id),
  originalName: doc.originalName,
  mimeType: doc.mimeType,
  sizeBytes: doc.sizeBytes,
  pageCount: doc.pageCount,
  chunkCount: doc.chunkCount,
  charCount: doc.charCount,
  storageBackend: doc.storageBackend,
  retrievalMode: doc.retrievalMode,
  embeddingProvider: doc.embeddingProvider || null,
  embeddingModel: doc.embeddingModel || null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// GET /api/rag/status
const getRagStatus = (req, res) => {
  res.json({
    data: {
      maxBytes: MAX_PDF_BYTES,
      maxLabel: "less than 1 MB",
      storageBackend: "mongodb",
      llm: getLlmStatus(),
    },
  });
};

// GET /api/rag/documents
const listDocuments = async (req, res, next) => {
  try {
    const docs = await RagDocument.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      count: docs.length,
      data: docs.map(formatDocMeta),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/rag/documents
const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please attach a PDF file using the 'file' field.",
      });
    }

    const originalName = sanitizeFilename(req.file.originalname);
    const mimeType = String(req.file.mimetype || "").toLowerCase();

    if (
      !originalName.toLowerCase().endsWith(".pdf") &&
      !ALLOWED_MIME_TYPES.has(mimeType)
    ) {
      return res.status(400).json({
        message: "Only PDF files are supported.",
      });
    }

    if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType)) {
      return res.status(400).json({
        message: "Only PDF files are supported.",
      });
    }

    const buffer = req.file.buffer;
    validatePdfBuffer(buffer);

    const sha256 = sha256Hex(buffer);
    const existing = await RagDocument.findOne({
      owner: req.user._id,
      sha256,
    })
      .select("_id originalName")
      .lean();

    if (existing) {
      return res.status(409).json({
        message: `This exact PDF is already uploaded as "${existing.originalName}".`,
      });
    }

    const { pages, pageCount, charCount } = await extractPdfPages(buffer);
    const chunks = chunkPages(pages);

    if (chunks.length === 0) {
      return res.status(400).json({
        message: "Could not extract usable text chunks from this PDF.",
      });
    }

    let retrievalMode = "bm25";
    let embeddingProvider = null;
    let embeddingModel = null;
    let vectors = null;
    let warning = null;

    const llmStatus = getLlmStatus();
    if (llmStatus.embeddingsConfigured) {
      try {
        const result = await embedTexts(chunks.map((c) => c.content));
        if (result && result.vectors.length === chunks.length) {
          vectors = result.vectors;
          retrievalMode = "vector";
          embeddingProvider = result.provider;
          embeddingModel = result.model;
        }
      } catch (embedError) {
        console.warn("Embedding generation failed, falling back to BM25:", embedError.message);
        warning =
          "Uploaded and indexed with keyword (BM25) search because embeddings could not be generated.";
      }
    }

    const doc = await RagDocument.create({
      owner: req.user._id,
      originalName,
      mimeType: "application/pdf",
      sizeBytes: buffer.length,
      sha256,
      pageCount,
      chunkCount: chunks.length,
      charCount,
      storageBackend: "mongodb",
      fileData: buffer,
      retrievalMode,
      embeddingProvider,
      embeddingModel,
    });

    try {
      await RagChunk.insertMany(
        chunks.map((chunk, index) => ({
          document: doc._id,
          owner: req.user._id,
          chunkIndex: chunk.chunkIndex,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          content: chunk.content,
          embedding: vectors ? vectors[index] : undefined,
        }))
      );
    } catch (insertError) {
      await RagDocument.deleteOne({ _id: doc._id });
      throw insertError;
    }

    return res.status(201).json({
      message: warning
        ? `PDF indexed (${chunks.length} chunks). ${warning}`
        : `PDF uploaded and indexed (${pageCount} page${pageCount === 1 ? "" : "s"}, ${chunks.length} chunk${chunks.length === 1 ? "" : "s"}).`,
      warning,
      data: formatDocMeta(doc),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This exact PDF has already been uploaded.",
      });
    }
    return next(error);
  }
};

// GET /api/rag/documents/:id/file
const downloadDocumentFile = async (req, res, next) => {
  try {
    const doc = await RagDocument.findOne({
      _id: req.params.id,
      owner: req.user._id,
    }).select("+fileData originalName mimeType sizeBytes");

    if (!doc || !doc.fileData) {
      return res.status(404).json({
        message: "Document not found",
      });
    }

    const asciiName = doc.originalName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
    const encodedName = encodeURIComponent(doc.originalName);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`
    );
    res.setHeader("Content-Length", String(doc.fileData.length));
    return res.send(doc.fileData);
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/rag/documents/:id
const deleteDocument = async (req, res, next) => {
  try {
    const doc = await RagDocument.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    }).select("_id originalName");

    if (!doc) {
      return res.status(404).json({
        message: "Document not found",
      });
    }

    await RagChunk.deleteMany({
      document: doc._id,
      owner: req.user._id,
    });

    return res.json({
      message: `Deleted "${doc.originalName}".`,
      data: { id: String(doc._id) },
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/rag/ask
const askQuestion = async (req, res, next) => {
  try {
    const question =
      typeof req.body?.question === "string" ? req.body.question.trim() : "";

    if (!question) {
      return res.status(400).json({
        message: "Please enter a question to ask your documents.",
      });
    }

    if (question.length > 2000) {
      return res.status(400).json({
        message: "Question must be 2000 characters or fewer.",
      });
    }

    const rawTopK = Number(req.body?.topK);
    const topK = Number.isFinite(rawTopK)
      ? Math.min(8, Math.max(1, Math.round(rawTopK)))
      : 5;

    let selectedDocIds = null;
    if (Array.isArray(req.body?.documentIds) && req.body.documentIds.length > 0) {
      const invalidId = req.body.documentIds.find(
        (id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)
      );
      if (invalidId) {
        return res.status(400).json({
          message: "One or more selected document IDs are invalid.",
        });
      }
      selectedDocIds = req.body.documentIds.map((id) => new mongoose.Types.ObjectId(id));
    }

    const docFilter = { owner: req.user._id };
    if (selectedDocIds) {
      docFilter._id = { $in: selectedDocIds };
    }

    const docs = await RagDocument.find(docFilter)
      .select("_id originalName retrievalMode embeddingProvider embeddingModel")
      .lean();

    if (docs.length === 0) {
      return res.status(400).json({
        message: selectedDocIds
          ? "Selected document(s) were not found."
          : "Upload at least one PDF document before asking questions.",
      });
    }

    const docMap = new Map(docs.map((d) => [String(d._id), d]));
    const docIds = docs.map((d) => d._id);

    const chunks = await RagChunk.find({
      owner: req.user._id,
      document: { $in: docIds },
    })
      .select("document chunkIndex pageStart pageEnd content embedding")
      .lean();

    if (chunks.length === 0) {
      return res.status(400).json({
        message: "No indexed content found for the selected document(s).",
      });
    }

    const llmStatus = getLlmStatus();
    const embeddingDims = new Set(
      chunks.map((c) => (Array.isArray(c.embedding) ? c.embedding.length : 0))
    );
    const sameEmbeddingModel =
      llmStatus.embeddingsConfigured &&
      docs.every(
        (d) =>
          d.retrievalMode === "vector" &&
          d.embeddingProvider === llmStatus.embeddingProvider &&
          d.embeddingModel === llmStatus.embeddingModel
      );
    const canEmbedQuery =
      sameEmbeddingModel &&
      embeddingDims.size === 1 &&
      Array.from(embeddingDims)[0] > 0;

    let queryEmbedding = null;
    if (canEmbedQuery) {
      try {
        const embedded = await embedTexts([question]);
        if (embedded && embedded.vectors.length === 1) {
          queryEmbedding = embedded.vectors[0];
        }
      } catch (embedError) {
        console.warn("Query embedding failed, falling back to BM25:", embedError.message);
      }
    }

    const { ranked, mode } = rankChunks({
      query: question,
      chunks,
      queryEmbedding,
      topK,
    });

    const sources = ranked.map((item, idx) => {
      const doc = docMap.get(String(item.chunk.document));
      return {
        label: `S${idx + 1}`,
        documentId: String(item.chunk.document),
        documentName: doc?.originalName || "Unknown PDF",
        chunkIndex: item.chunk.chunkIndex,
        pageStart: item.chunk.pageStart,
        pageEnd: item.chunk.pageEnd,
        score: Number(item.score.toFixed(4)),
        excerpt: item.chunk.content,
      };
    });

    if (!llmStatus.configured) {
      return res.json({
        llmConfigured: false,
        answer: null,
        message:
          "No LLM API key is configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, or OLLAMA_BASE_URL to .env and restart the server to generate answers. Showing the most relevant excerpts from your PDF(s).",
        retrievalMode: mode,
        sources,
        llm: llmStatus,
      });
    }

    const generated = await generateGroundedAnswer({ question, sources });

    return res.json({
      llmConfigured: true,
      answer: generated.answer,
      message: null,
      retrievalMode: mode,
      sources,
      llm: {
        ...llmStatus,
        provider: generated.provider,
        model: generated.model,
        usage: generated.usage,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getRagStatus,
  listDocuments,
  uploadDocument,
  downloadDocumentFile,
  deleteDocument,
  askQuestion,
};
