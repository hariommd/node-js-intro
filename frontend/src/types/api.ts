export type UserRole = "user" | "admin";

export interface User {
  _id: string;
  name: string;
  email: string;
  age: number;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface CurrentSessionInfo {
  id: string;
  createdAt: string;
  expiresAt: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  expiresAt: string;
  data: User;
}

export interface MeResponse {
  data: User;
  session: CurrentSessionInfo;
}

export interface AdminOverview {
  totalUsers: number;
  adminCount: number;
  activeUsersCount: number;
  activeSessionsCount: number;
}

export interface AdminSession {
  id: string;
  user: User;
  createdAt: string;
  expiresAt: string;
  userAgent: string;
  ipAddress: string;
  isCurrent: boolean;
}

export interface AdminUser extends User {
  activeSessions: number;
  isOnline: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  age: number;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RagLlmStatus {
  configured: boolean;
  provider: string | null;
  model: string | null;
  embeddingsConfigured: boolean;
  embeddingProvider: string | null;
  embeddingModel: string | null;
}

export interface RagStatus {
  maxBytes: number;
  maxLabel: string;
  storageBackend: "mongodb" | "s3";
  llm: RagLlmStatus;
}

export interface RagDocument {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  chunkCount: number;
  charCount: number;
  storageBackend: "mongodb" | "s3";
  retrievalMode: "vector" | "bm25";
  embeddingProvider: string | null;
  embeddingModel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RagSource {
  label: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  pageStart: number;
  pageEnd: number;
  score: number;
  excerpt: string;
}

export interface RagAskResponse {
  llmConfigured: boolean;
  answer: string | null;
  message: string | null;
  retrievalMode: "hybrid" | "bm25";
  sources: RagSource[];
  llm: RagLlmStatus & {
    usage?: {
      promptTokens: number | null;
      completionTokens: number | null;
      totalTokens: number | null;
    } | null;
  };
}
