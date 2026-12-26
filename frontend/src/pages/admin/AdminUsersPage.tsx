import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { useAuth } from "../../context/AuthContext";
import type { AdminUser, UserRole } from "../../types/api";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Spinner } from "../../components/ui/Spinner";

type PendingUserAction =
  | { type: "end-sessions"; user: AdminUser }
  | { type: "delete"; user: AdminUser };

export const AdminUsersPage = () => {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(
    null
  );

  const loadUsers = useCallback(async (background = false) => {
    if (background) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const response = await api.admin.getUsers();
      setUsers(response.data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to load users."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers(false);
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleRoleChange = async (target: AdminUser, nextRole: UserRole) => {
    if (target.role === nextRole) return;
    setError(null);
    setNotice(null);
    setBusyUserId(target._id);

    try {
      const res = await api.admin.updateUserRole(target._id, nextRole);
      setNotice(res.message);
      await loadUsers(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to update user role."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const executeConfirmedAction = async () => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    setError(null);
    setNotice(null);
    setBusyUserId(action.user._id);

    try {
      if (action.type === "end-sessions") {
        const res = await api.admin.revokeUserSessions(action.user._id);
        setNotice(res.message);
      } else {
        const res = await api.admin.deleteUser(action.user._id);
        setNotice(res.message);
      }
      await loadUsers(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Action failed. Please try again."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Admin · Users
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Users &amp; roles
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {users.length} registered account(s). Promote users to admin or
              end their active sessions.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={() => void loadUsers(true)}
            disabled={isRefreshing || isLoading}
          >
            <RefreshCw
              className={`size-4 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>

        <div className="relative max-w-md">
          <label htmlFor="user-search" className="sr-only">
            Search users
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="user-search"
            type="search"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or role..."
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
              <Spinner label="Loading users..." />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-slate-600">
              No users match your search.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="users-table-caption"
              className="table-wrapper"
            >
              <table className="responsive-table">
                <caption id="users-table-caption" className="sr-only">
                  Registered users with role and session status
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
                      Status
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Age
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3.5">
                      Joined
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
                  {filteredUsers.map((account) => {
                    const isSelf = currentUser?._id === account._id;
                    const isBusy = busyUserId === account._id;

                    return (
                      <tr key={account._id}>
                        <th
                          scope="row"
                          className="border-b border-slate-100 px-5 py-3.5 font-normal"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-900">
                              {account.name}
                            </span>
                            {isSelf ? <Badge variant="brand">You</Badge> : null}
                          </div>
                          <p className="text-xs text-slate-500">
                            {account.email}
                          </p>
                        </th>

                        <td
                          data-label="Role"
                          className="border-b border-slate-100 px-4 py-3.5"
                        >
                          <label htmlFor={`role-${account._id}`} className="sr-only">
                            Role for {account.name}
                          </label>
                          <select
                            id={`role-${account._id}`}
                            value={account.role}
                            disabled={isSelf || isBusy}
                            onChange={(e) =>
                              void handleRoleChange(
                                account,
                                e.target.value as UserRole
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/25 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>

                        <td
                          data-label="Status"
                          className="border-b border-slate-100 px-4 py-3.5"
                        >
                          {account.isOnline ? (
                            <Badge variant="success" dot>
                              Online ({account.activeSessions})
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Offline</Badge>
                          )}
                        </td>

                        <td
                          data-label="Age"
                          className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600 tabular-nums"
                        >
                          {account.age}
                        </td>

                        <td
                          data-label="Joined"
                          className="border-b border-slate-100 px-4 py-3.5 text-xs text-slate-600"
                        >
                          {formatDateTime(account.createdAt)}
                        </td>

                        <td
                          data-label="Actions"
                          className="border-b border-slate-100 px-5 py-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {account.activeSessions > 0 && !isSelf ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  setPendingAction({
                                    type: "end-sessions",
                                    user: account,
                                  })
                                }
                              >
                                <LogOut className="size-3.5" aria-hidden="true" />
                                End sessions
                              </Button>
                            ) : null}

                            <Button
                              variant="danger"
                              size="sm"
                              disabled={isSelf || isBusy}
                              title={
                                isSelf
                                  ? "You cannot delete your own account"
                                  : `Delete ${account.name}`
                              }
                              onClick={() =>
                                setPendingAction({
                                  type: "delete",
                                  user: account,
                                })
                              }
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Delete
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
          pendingAction?.type === "end-sessions"
            ? `End all sessions for ${pendingAction.user.name}?`
            : `Delete ${pendingAction?.user.name ?? "user"}?`
        }
        description={
          pendingAction?.type === "end-sessions"
            ? `This will immediately sign out all ${pendingAction.user.activeSessions} active session(s) for ${pendingAction.user.name}.`
            : `This permanently deletes ${pendingAction?.user.name ?? "this user"} (${pendingAction?.user.email ?? ""}) and revokes all of their active sessions.`
        }
        confirmLabel={
          pendingAction?.type === "end-sessions"
            ? "End all sessions"
            : "Delete user"
        }
        onCancel={() => setPendingAction(null)}
        onConfirm={() => void executeConfirmedAction()}
      />
    </AppShell>
  );
};
