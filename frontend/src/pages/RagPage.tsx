import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSearch,
  FileText,
  Info,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api, ApiError } from "../lib/api";
import { formatDateTime, formatFileSize } from "../lib/format";
import type {
  RagAskResponse,
  RagDocument,
  RagSource,
  RagStatus,
} from "../types/api";
import { AppShell } from "../components/layout/AppShell";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Spinner } from "../components/ui/Spinner";

const ONE_MB_BYTES = 1024 * 1024;

interface ConversationEntry {
  id: string;
  question: string;
  askedAt: string;
  response: RagAskResponse;
}

const formatPageRange = (pageStart: number, pageEnd: number): string =>
  pageStart === pageEnd ? `p. ${pageStart}` : `pp. ${pageStart}–${pageEnd}`;

const renderCitedParagraph = (text: string, keyPrefix: string) => {
  const parts = text.split(/(\[S\d+\])/g);
  return parts.map((part, index) => {
    if (/^\[S\d+\]$/.test(part)) {
      return (
        <span
          key={`${keyPrefix}-cite-${index}`}
          className="mx-0.5 inline-flex items-center rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200"
        >
          {part}
        </span>
      );
    }
    return part;
  });
};

const renderAnswer = (answer: string) => {
  const blocks = answer.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-800">
      {blocks.map((block, blockIndex) => (
        <p key={`block-${blockIndex}`} className="whitespace-pre-line">
          {renderCitedParagraph(block, `block-${blockIndex}`)}
        </p>
      ))}
    </div>
  );
};

const SourceCard = ({ source }: { source: RagSource }) => (
  <details className="rounded-xl border border-slate-200 bg-slate-50/70 transition-colors open:bg-white">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
      <span className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
          {source.label}
        </span>
        <span className="truncate">{source.documentName}</span>
        <span className="shrink-0 text-slate-500">
          {formatPageRange(source.pageStart, source.pageEnd)}
        </span>
      </span>
      <span className="shrink-0 tabular-nums text-slate-500">
        {(source.score * 100).toFixed(0)}% match
      </span>
    </summary>
    <div className="border-t border-slate-200 px-3 py-2.5">
      <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
        {source.excerpt}
      </p>
    </div>
  </details>
);

export const RagPage = () => {
  const [status, setStatus] = useState<RagStatus | null>(null);
  const [documents, setDocuments] = useState<RagDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<RagDocument | null>(null);

  const [question, setQuestion] = useState("");
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [entries, setEntries] = useState<ConversationEntry[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "RAG Documents | AI Lab Console";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const loadWorkspace = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    setPageError(null);
    try {
      const [statusRes, docsRes] = await Promise.all([
        api.rag.getStatus(),
        api.rag.getDocuments(),
      ]);
      setStatus(statusRes.data);
      setDocuments(docsRes.data);
      setSelectedDocIds((prev) =>
        prev.filter((id) => docsRes.data.some((doc) => doc.id === id))
      );
    } catch (err) {
      setPageError(
        err instanceof ApiError
          ? err.message
          : "Unable to load RAG documents."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace(true);
  }, [loadWorkspace]);

  useEffect(() => {
    if (entries.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [entries.length]);

  const validateSelectedFile = (file: File | null): string | null => {
    if (!file) {
      return "Please select a PDF file to upload.";
    }
    const isPdfExt = file.name.toLowerCase().endsWith(".pdf");
    const isPdfMime =
      !file.type ||
      file.type === "application/pdf" ||
      file.type === "application/x-pdf";

    if (!isPdfExt && !isPdfMime) {
      return "Only PDF files (.pdf) are supported.";
    }
    if (file.size === 0) {
      return "The selected file is empty.";
    }
    const limitBytes = status?.maxBytes ?? ONE_MB_BYTES - 1;
    if (file.size > limitBytes) {
      return `PDF must be strictly less than 1 MB (selected file is ${formatFileSize(file.size)}).`;
    }
    return null;
  };

  const applyCandidateFile = (file: File | null) => {
    setNotice(null);
    setWarning(null);
    const error = validateSelectedFile(file);
    setUploadError(error);
    setSelectedFile(file);
  };

  const handleFileChange = (fileList: FileList | null) => {
    const file = fileList?.[0] ?? null;
    applyCandidateFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    applyCandidateFile(file);
  };

  const handleUploadSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    setWarning(null);

    const validationMessage = validateSelectedFile(selectedFile);
    if (validationMessage || !selectedFile) {
      setUploadError(validationMessage || "Please select a PDF file to upload.");
      fileInputRef.current?.focus();
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    try {
      const res = await api.rag.uploadDocument(selectedFile);
      setNotice(res.message);
      setWarning(res.warning || null);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await loadWorkspace(false);
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : "Upload failed. Please try again."
      );
      fileInputRef.current?.focus();
    } finally {
      setIsUploading(false);
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  };

  const handleDownload = async (doc: RagDocument) => {
    setPageError(null);
    setBusyDocId(doc.id);
    try {
      await api.rag.downloadDocumentFile(doc.id, doc.originalName);
    } catch (err) {
      setPageError(
        err instanceof ApiError ? err.message : "Failed to download PDF."
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const handleConfirmDelete = async () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target) return;

    setPageError(null);
    setNotice(null);
    setWarning(null);
    setBusyDocId(target.id);
    try {
      const res = await api.rag.deleteDocument(target.id);
      setNotice(res.message);
      await loadWorkspace(false);
    } catch (err) {
      setPageError(
        err instanceof ApiError ? err.message : "Unable to delete document."
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const handleAskSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPageError(null);

    const trimmed = question.trim();
    if (!trimmed) {
      setQuestionError("Please enter a question about your uploaded PDF(s).");
      questionRef.current?.focus();
      return;
    }

    if (documents.length === 0) {
      setQuestionError("Upload at least one PDF document first.");
      fileInputRef.current?.focus();
      return;
    }

    setQuestionError(null);
    setIsAsking(true);
    try {
      const response = await api.rag.ask({
        question: trimmed,
        documentIds: selectedDocIds.length > 0 ? selectedDocIds : undefined,
        topK: 5,
      });
      setEntries((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          question: trimmed,
          askedAt: new Date().toISOString(),
          response,
        },
      ]);
      setQuestion("");
    } catch (err) {
      setQuestionError(
        err instanceof ApiError
          ? err.message
          : "Unable to answer right now. Please try again."
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleQuestionKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      // Guard against premature submit during IME composition (including Safari keyCode 229)
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      event.currentTarget.form?.requestSubmit();
    }
  };

  const llm = status?.llm;
  const searchScopeLabel =
    selectedDocIds.length === 0
      ? `All uploaded PDFs (${documents.length})`
      : `${selectedDocIds.length} selected PDF${selectedDocIds.length === 1 ? "" : "s"}`;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              RAG Document Q&amp;A
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Upload text-based PDFs smaller than 1 MB and ask questions grounded directly in their content.
            </p>
          </div>

          {llm ? (
            <div className="flex flex-wrap items-center gap-2">
              {llm.configured ? (
                <Badge variant="success" dot>
                  LLM: {llm.provider} ({llm.model})
                </Badge>
              ) : (
                <Badge variant="warning" dot>
                  LLM key not configured
                </Badge>
              )}
              <Badge variant={llm.embeddingsConfigured ? "brand" : "neutral"}>
                {llm.embeddingsConfigured
                  ? `Hybrid (${llm.embeddingProvider} embeddings)`
                  : "Keyword search (BM25)"}
              </Badge>
            </div>
          ) : null}
        </div>

        {llm && !llm.configured ? (
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-medium">Add an LLM API key to enable generated answers</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                You can upload PDFs and retrieve matching excerpts right now. To have the LLM answer from them, add{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">GEMINI_API_KEY</code>,{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">OPENAI_API_KEY</code>,{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">ANTHROPIC_API_KEY</code>, or{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">OLLAMA_BASE_URL</code>{" "}
                to <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env</code> and restart the server.
              </p>
            </div>
          </div>
        ) : null}

        {pageError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{pageError}</span>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        {warning ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{warning}</span>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: upload + user documents */}
          <div className="space-y-6 lg:col-span-5">
            <section
              aria-labelledby="rag-upload-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Upload className="size-4" aria-hidden="true" />
                </span>
                <h2
                  id="rag-upload-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Upload PDF
                </h2>
              </div>

              <form
                onSubmit={handleUploadSubmit}
                aria-labelledby="rag-upload-heading"
                className="mt-4 space-y-4"
                noValidate
              >
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`rounded-xl border border-dashed p-4 transition-colors ${
                    isDragActive
                      ? "border-indigo-500 bg-indigo-50/70"
                      : uploadError
                        ? "border-rose-300 bg-rose-50/40"
                        : "border-slate-300 bg-slate-50/60"
                  }`}
                >
                  <label
                    htmlFor="rag-pdf-input"
                    className="block text-sm font-medium text-slate-800"
                  >
                    PDF document <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <p
                    id="rag-pdf-hint"
                    className="mt-1 mb-3 text-xs text-slate-500"
                  >
                    PDF only, strictly less than 1 MB, text-based (stored in MongoDB while S3 is skipped).
                  </p>
                  <input
                    ref={fileInputRef}
                    id="rag-pdf-input"
                    name="file"
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    aria-invalid={uploadError ? "true" : "false"}
                    aria-describedby={
                      uploadError ? "rag-pdf-hint rag-pdf-error" : "rag-pdf-hint"
                    }
                    onChange={(e) => handleFileChange(e.target.files)}
                    className="block w-full cursor-pointer text-sm text-slate-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />

                  {selectedFile ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-slate-800">
                        <FileText className="size-4 shrink-0 text-indigo-600" aria-hidden="true" />
                        <span className="truncate font-medium">{selectedFile.name}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-slate-500">
                        {formatFileSize(selectedFile.size)}
                      </span>
                    </div>
                  ) : null}
                </div>

                {uploadError ? (
                  <p
                    id="rag-pdf-error"
                    role="alert"
                    className="flex items-start gap-1.5 text-xs font-medium text-rose-600"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{uploadError}</span>
                  </p>
                ) : null}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isUploading}
                >
                  {isUploading ? (
                    <>
                      <Spinner size="sm" label="Uploading and indexing PDF..." />
                      <span>Uploading &amp; indexing...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="size-4" aria-hidden="true" />
                      <span>Upload &amp; Index PDF</span>
                    </>
                  )}
                </Button>
              </form>
            </section>

            <section
              aria-labelledby="rag-docs-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2
                    id="rag-docs-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Your Documents
                  </h2>
                  <Badge variant="neutral">{documents.length}</Badge>
                </div>

                {documents.length > 0 && selectedDocIds.length > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedDocIds([])}
                  >
                    Clear filter
                  </Button>
                ) : null}
              </div>

              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner label="Loading your documents..." />
                </div>
              ) : documents.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                  <FileSearch className="mx-auto size-6 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    No PDFs uploaded yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload a PDF under 1 MB above to start asking questions.
                  </p>
                </div>
              ) : (
                <fieldset className="mt-4 space-y-2.5">
                  <legend className="mb-2 text-xs text-slate-500">
                    Check specific documents to limit search scope, or leave all unchecked to search every PDF.
                  </legend>
                  {documents.map((doc) => {
                    const checkboxId = `rag-doc-select-${doc.id}`;
                    const isChecked = selectedDocIds.includes(doc.id);
                    const isBusy = busyDocId === doc.id;

                    return (
                      <div
                        key={doc.id}
                        className={`rounded-xl border p-3 transition-colors ${
                          isChecked
                            ? "border-indigo-300 bg-indigo-50/40"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleDocSelection(doc.id)}
                            className="mt-1 size-4 shrink-0 cursor-pointer rounded border-slate-300 accent-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                          />
                          <div className="min-w-0 flex-1">
                            <label
                              htmlFor={checkboxId}
                              className="block cursor-pointer truncate text-sm font-medium text-slate-900"
                            >
                              {doc.originalName}
                            </label>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                              <span className="tabular-nums">
                                {formatFileSize(doc.sizeBytes)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {doc.pageCount} page{doc.pageCount === 1 ? "" : "s"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {doc.chunkCount} chunk{doc.chunkCount === 1 ? "" : "s"}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  variant={doc.retrievalMode === "vector" ? "brand" : "neutral"}
                                  className="px-2 py-0 text-[10px]"
                                >
                                  {doc.retrievalMode === "vector" ? "Vector" : "BM25"}
                                </Badge>
                                <span className="text-[11px] text-slate-400">
                                  {formatDateTime(doc.createdAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isBusy}
                                  aria-label={`Download ${doc.originalName}`}
                                  onClick={() => void handleDownload(doc)}
                                >
                                  <Download className="size-3.5" aria-hidden="true" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isBusy}
                                  aria-label={`Delete ${doc.originalName}`}
                                  className="text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => setPendingDelete(doc)}
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </fieldset>
              )}
            </section>
          </div>

          {/* Right column: Q&A thread + prompt box */}
          <section
            aria-labelledby="rag-ask-heading"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Sparkles className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="rag-ask-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Ask Your Documents
                  </h2>
                  <p className="text-xs text-slate-500">
                    Scope: {searchScopeLabel}
                  </p>
                </div>
              </div>

              {entries.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEntries([])}
                >
                  Clear thread
                </Button>
              ) : null}
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 max-h-[36rem] min-h-[20rem]">
              {entries.length === 0 ? (
                <div className="flex h-full min-h-[16rem] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                  <FileSearch className="size-8 text-slate-400" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-slate-800">
                    Ask a question grounded in your uploaded PDFs
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                    Relevant passages are retrieved with page citations so you can verify every claim directly against your document.
                  </p>
                </div>
              ) : (
                entries.map((entry) => (
                  <article key={entry.id} className="space-y-3">
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-2.5 text-sm text-white shadow-xs">
                      <p className="whitespace-pre-line">{entry.question}</p>
                    </div>

                    <div className="space-y-3 rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Sparkles className="size-3.5 text-indigo-600" aria-hidden="true" />
                          {entry.response.llmConfigured
                            ? `Answer (${entry.response.llm.provider} · ${entry.response.llm.model})`
                            : "Retrieved Excerpts"}
                        </span>
                        <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                          {entry.response.retrievalMode === "hybrid"
                            ? "Hybrid vector + BM25"
                            : "BM25 keyword"}
                        </Badge>
                      </div>

                      {entry.response.answer ? (
                        renderAnswer(entry.response.answer)
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                          {entry.response.message}
                        </div>
                      )}

                      {entry.response.sources.length > 0 ? (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                            Sources ({entry.response.sources.length})
                          </p>
                          <div className="space-y-1.5">
                            {entry.response.sources.map((source) => (
                              <SourceCard
                                key={`${entry.id}-${source.label}`}
                                source={source}
                              />
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))
              )}

              {isAsking ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
                >
                  <Spinner size="sm" label="Searching documents and generating answer..." />
                  <span>Searching your PDF(s) and preparing the answer...</span>
                </div>
              ) : null}
              <div ref={threadEndRef} />
            </div>

            <form
              onSubmit={handleAskSubmit}
              aria-labelledby="rag-ask-heading"
              className="border-t border-slate-200 p-4"
              noValidate
            >
              <label
                htmlFor="rag-question-input"
                className="block text-sm font-medium text-slate-800"
              >
                Your question
              </label>
              <p
                id="rag-question-hint"
                className="mt-0.5 mb-2 text-xs text-slate-500"
              >
                Press Enter to ask, Shift+Enter for a new line.
              </p>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <textarea
                  ref={questionRef}
                  id="rag-question-input"
                  name="question"
                  rows={2}
                  maxLength={2000}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    if (questionError) setQuestionError(null);
                  }}
                  onKeyDown={handleQuestionKeyDown}
                  aria-invalid={questionError ? "true" : "false"}
                  aria-describedby={
                    questionError
                      ? "rag-question-hint rag-question-error"
                      : "rag-question-hint"
                  }
                  placeholder="e.g. Summarize the key findings or list the dates mentioned in the PDF..."
                  className="min-h-[3.25rem] flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-600 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-600/25 sm:text-sm"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={isAsking}
                  className="shrink-0"
                >
                  <Send className="size-4" aria-hidden="true" />
                  <span>{isAsking ? "Asking..." : "Ask"}</span>
                </Button>
              </div>

              {questionError ? (
                <p
                  id="rag-question-error"
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-xs font-medium text-rose-600"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{questionError}</span>
                </p>
              ) : null}
            </form>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete PDF document?"
        description={
          pendingDelete
            ? `This will permanently delete "${pendingDelete.originalName}" and all ${pendingDelete.chunkCount} indexed text chunk${pendingDelete.chunkCount === 1 ? "" : "s"}.`
            : ""
        }
        confirmLabel="Delete PDF"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
};
