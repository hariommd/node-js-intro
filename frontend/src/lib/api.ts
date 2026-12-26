import type {
  AdminOverview,
  AdminSession,
  AdminUser,
  AuthResponse,
  LoginPayload,
  MeResponse,
  RagAskResponse,
  RagDocument,
  RagStatus,
  RegisterPayload,
  UserRole,
} from "../types/api";

const TOKEN_STORAGE_KEY = "ai_lab_auth_token";

export class ApiError extends Error {
  status: number;
  errors?: string[];

  constructor(message: string, status: number, errors?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

type UnauthorizedListener = () => void;

let onUnauthorizedListener: UnauthorizedListener | null = null;

export const setUnauthorizedListener = (listener: UnauthorizedListener | null) => {
  onUnauthorizedListener = listener;
};

export const getStoredToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token: string | null) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
};

interface RequestOptions extends RequestInit {
  auth?: boolean;
  notifyOn401?: boolean;
}

const request = async <T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> => {
  const { auth = true, notifyOn401 = true, headers, body, ...rest } = options;
  const finalHeaders = new Headers(headers);

  if (body && !(body instanceof FormData) && !finalHeaders.has("Content-Type")) {
    finalHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      finalHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(path, {
    ...rest,
    headers: finalHeaders,
    body,
  });

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    if (response.status === 401 && auth && notifyOn401 && onUnauthorizedListener) {
      onUnauthorizedListener();
    }

    const message =
      (payload && typeof payload.message === "string" && payload.message) ||
      `Request failed (${response.status})`;
    const errors =
      payload && Array.isArray(payload.errors) ? payload.errors : undefined;

    throw new ApiError(message, response.status, errors);
  }

  return payload as T;
};

export const api = {
  auth: {
    register: (data: RegisterPayload) =>
      request<AuthResponse>("/api/auth/register", {
        method: "POST",
        auth: false,
        notifyOn401: false,
        body: JSON.stringify(data),
      }),
    login: (data: LoginPayload) =>
      request<AuthResponse>("/api/auth/login", {
        method: "POST",
        auth: false,
        notifyOn401: false,
        body: JSON.stringify(data),
      }),
    logout: () =>
      request<{ message: string }>("/api/auth/logout", {
        method: "POST",
        notifyOn401: false,
      }),
    me: () =>
      request<MeResponse>("/api/auth/me", {
        method: "GET",
      }),
  },
  admin: {
    getOverview: () =>
      request<{ data: AdminOverview }>("/api/admin/overview"),
    getSessions: () =>
      request<{ count: number; activeUsersCount: number; data: AdminSession[] }>(
        "/api/admin/sessions"
      ),
    revokeSession: (sessionId: string) =>
      request<{
        message: string;
        data: { sessionId: string; userId: string; revokedSelf: boolean };
      }>(`/api/admin/sessions/${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
      }),
    revokeUserSessions: (userId: string) =>
      request<{
        message: string;
        deletedCount: number;
        revokedSelf: boolean;
      }>(`/api/admin/users/${encodeURIComponent(userId)}/sessions`, {
        method: "DELETE",
      }),
    getUsers: () =>
      request<{ count: number; data: AdminUser[] }>("/api/admin/users"),
    updateUserRole: (userId: string, role: UserRole) =>
      request<{ message: string; data: AdminUser }>(
        `/api/admin/users/${encodeURIComponent(userId)}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role }),
        }
      ),
    deleteUser: (userId: string) =>
      request<{ message: string }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "DELETE",
      }),
  },
  rag: {
    getStatus: () =>
      request<{ data: RagStatus }>("/api/rag/status"),
    getDocuments: () =>
      request<{ count: number; data: RagDocument[] }>("/api/rag/documents"),
    uploadDocument: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<{
        message: string;
        warning?: string | null;
        data: RagDocument;
      }>("/api/rag/documents", {
        method: "POST",
        body: formData,
      });
    },
    downloadDocumentFile: async (documentId: string, fallbackName: string) => {
      const token = getStoredToken();
      const headers = new Headers();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      const response = await fetch(
        `/api/rag/documents/${encodeURIComponent(documentId)}/file`,
        { method: "GET", headers }
      );
      if (!response.ok) {
        if (response.status === 401 && onUnauthorizedListener) {
          onUnauthorizedListener();
        }
        const contentType = response.headers.get("content-type") || "";
        const payload = contentType.includes("application/json")
          ? await response.json()
          : null;
        const message =
          (payload && typeof payload.message === "string" && payload.message) ||
          `Download failed (${response.status})`;
        throw new ApiError(message, response.status);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fallbackName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    deleteDocument: (documentId: string) =>
      request<{ message: string; data: { id: string } }>(
        `/api/rag/documents/${encodeURIComponent(documentId)}`,
        { method: "DELETE" }
      ),
    ask: (payload: { question: string; documentIds?: string[]; topK?: number }) =>
      request<RagAskResponse>("/api/rag/ask", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
};
