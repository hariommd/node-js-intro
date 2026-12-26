import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import {
  formatDateTime,
  formatRelativeTime,
  parseUserAgentLabel,
} from "../../lib/format";
import { useAuth } from "../../context/AuthContext";
import type { AdminSession } from "../../types/api";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Spinner } from "../../components/ui/Spinner";

type PendingAction =
  | { type: "single"; session: AdminSession }
  | { type: "all"; userId: string; userName: string; count: number };

export const AdminSessionsPage = () => {
  const { clearLocalSession } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [activeUsersCount, setActiveUsersCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const loadSessions = useCallback(async (background = false) => {
    if (background) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const response = await api.admin.getSessions();
      setSessions(response.data);
      setActiveUsersCount(response.activeUsersCount);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load active sessions."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions(false);
  }, [loadSessions]);

  useEffect(() => {
    if (!autoRefresh) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadSessions(true);
      }
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [autoRefresh, loadSessions]);

  const sessionCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    for (const session of sessions) {
      const id = session.user._id;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    return counts;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.user.name.toLowerCase().includes(q) ||
        s.user.email.toLowerCase().includes(q) ||
        (s.user.role || "user").toLowerCase().includes(q) ||
        parseUserAgentLabel(s.userAgent).toLowerCase().includes(q) ||
        s.ipAddress.toLowerCase().includes(q)
    );
  }, [sessions, searchQuery]);

  const executeConfirmedAction = async () => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    setError(null);
    setNotice(null);

    if (action.type === "single") {
      setBusyId(action.session.id);
      try {
        const res = await api.admin.revokeSession(action.session.id);
        if (res.data.revokedSelf) {
          clearLocalSession("You ended your current session.");
          navigate("/login", { replace: true });
          return;
        }
        setNotice(`Ended session for ${action.session.user.name}.`);
        await loadSessions(true);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Failed to end session."
        );
      } finally {
        setBusyId(null);
      }
      return;
    }

    setBusyId(action.userId);
    try {
      const res = await api.admin.revokeUserSessions(action.userId);
      if (res.revokedSelf) {
        clearLocalSession("You ended all of your active sessions.");
        navigate("/login", { replace: true });
        return;
      }
      setNotice(res.message);
      await loadSessions(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to end user sessions."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Admin · Sessions
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Active sessions
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {activeUsersCount} unique user(s) currently logged in across{" "}
              {sessions.length} active session(s).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="size-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              />
              Auto-refresh (30s)
            </label>

            <Button
              variant="secondary"
              onClick={() => void loadSessions(true)}
              disabled={isRefreshing || isLoading}
            >
              <RefreshCw
                className={`size-4 ${isRefreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        </div>

        <div className="relative max-w-md">
          <label htmlFor="session-search" className="sr-only">
            Filter active sessions
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="session-search"
            type="search"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by user, email, role, client, or IP..."
            className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/25"
          />
        </div>

        {notice ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner label="Loading active sessions..." />
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-slate-800">
                {searchQuery
                  ? "No active sessions match your search."
                  : "No active sessions found."}
              </p>
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Clear search
                </button>
              ) : null}
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="active-sessions-caption"
              className="table-wrapper"
            >
              <table className="responsive-table">
                <caption id="active-sessions-caption" className="sr-only">
                  Currently logged-in user sessions
                </caption>
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-5 py-3.5">
                      User
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Role
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Client / IP
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Signed in
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Expires
                    </th>
                    <th
                      scope="col"
                      className="border-b border-slate-200 px-5 py-3.5 text-right"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSessions.map((session) => {
                    const totalForUser =
                      sessionCountByUser.get(session.user._id) || 1;
                    const isBusy =
                      busyId === session.id || busyId === session.user._id;

                    return (
                      <tr key={session.id}>
                        <th
                          scope="row"
                          className="border-b border-slate-100 px-5 py-3.5 font-normal"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-900">
                              {session.user.name}
                            </span>
                            {session.isCurrent ? (
                              <Badge variant="success" dot>
                                This session
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-slate-500">
                            {session.user.email}
                          </p>
                        </th>

                        <td
                          data-label="Role"
                          className="border-b border-slate-100 px-4 py-3.5"
                        >
                          <Badge
                            variant={
                              session.user.role === "admin" ? "brand" : "neutral"
                            }
                          >
                            {session.user.role || "user"}
                          </Badge>
                        </td>

                        <td
                          data-label="Client / IP"
                          className="border-b border-slate-100 px-4 py-3.5 text-slate-700"
                        >
                          <div>
                            <p className="text-xs font-medium text-slate-800">
                              {parseUserAgentLabel(session.userAgent)}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {session.ipAddress || "—"}
                            </p>
                          </div>
                        </td>

                        <td
                          data-label="Signed in"
                          className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600"
                        >
                          <div>
                            <p className="font-medium text-slate-800">
                              {formatRelativeTime(session.createdAt)}
                            </p>
                            <p className="text-slate-500">
                              {formatDateTime(session.createdAt)}
                            </p>
                          </div>
                        </td>

                        <td
                          data-label="Expires"
                          className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600"
                        >
                          {formatDateTime(session.expiresAt)}
                        </td>

                        <td
                          data-label="Actions"
                          className="border-b border-slate-100 px-5 py-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {totalForUser > 1 ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  setPendingAction({
                                    type: "all",
                                    userId: session.user._id,
                                    userName: session.user.name,
                                    count: totalForUser,
                                  })
                                }
                              >
                                End all ({totalForUser})
                              </Button>
                            ) : null}

                            <Button
                              variant="danger"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                setPendingAction({ type: "single", session })
                              }
                            >
                              <LogOut className="size-3.5" aria-hidden="true" />
                              {isBusy ? "Ending..." : "End session"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === "all"
            ? `End all sessions for ${pendingAction.userName}?`
            : `End session for ${pendingAction?.session.user.name ?? "user"}?`
        }
        description={
          pendingAction?.type === "all"
            ? `This will immediately sign out all ${pendingAction.count} active session(s) for ${pendingAction.userName}. Their Bearer tokens will stop working right away.`
            : pendingAction?.session.isCurrent
              ? "This is your current admin session. Ending it will immediately sign you out and redirect you to the sign-in page."
              : `This will immediately revoke the ${parseUserAgentLabel(pendingAction?.session.userAgent)} session and require ${pendingAction?.session.user.name ?? "the user"} to sign in again.`
        }
        confirmLabel={
          pendingAction?.type === "all" ? "End all sessions" : "End session"
        }
        onCancel={() => setPendingAction(null)}
        onConfirm={() => void executeConfirmedAction()}
      />
    </AppShell>
  );
};
