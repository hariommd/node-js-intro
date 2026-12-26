import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { formatRelativeTime, parseUserAgentLabel } from "../../lib/format";
import type { AdminOverview, AdminSession } from "../../types/api";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";

export const AdminOverviewPage = () => {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [recentSessions, setRecentSessions] = useState<AdminSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (background = false) => {
    if (background) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const [overviewRes, sessionsRes] = await Promise.all([
        api.admin.getOverview(),
        api.admin.getSessions(),
      ]);
      setOverview(overviewRes.data);
      setRecentSessions(sessionsRes.data.slice(0, 6));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load admin overview right now."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const statCards = [
    {
      label: "Total users",
      value: overview?.totalUsers ?? "—",
      icon: Users,
      accent: "text-slate-700 bg-slate-100",
    },
    {
      label: "Currently logged in",
      value: overview?.activeUsersCount ?? "—",
      icon: UserCheck,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Active sessions",
      value: overview?.activeSessionsCount ?? "—",
      icon: Activity,
      accent: "text-indigo-700 bg-indigo-50",
    },
    {
      label: "Admin accounts",
      value: overview?.adminCount ?? "—",
      icon: ShieldCheck,
      accent: "text-amber-700 bg-amber-50",
    },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Admin Console
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              System overview
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor live user sessions, roles, and access across your app.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={() => void loadData(true)}
            disabled={isRefreshing || isLoading}
          >
            <RefreshCw
              className={`size-4 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
            <Spinner label="Loading overview..." />
          </div>
        ) : (
          <>
            <section
              aria-label="Key metrics"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {statCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600">
                        {card.label}
                      </span>
                      <span
                        className={`flex size-9 items-center justify-center rounded-xl ${card.accent}`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {card.value}
                    </p>
                  </div>
                );
              })}
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Recent active sessions
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest signed-in devices across all accounts.
                    </p>
                  </div>
                  <Link
                    to="/admin/sessions"
                    className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Manage all
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>

                {recentSessions.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-slate-500">
                    No active sessions found.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentSessions.map((session) => (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {session.user.name}
                            </p>
                            <Badge
                              variant={
                                session.user.role === "admin" ? "brand" : "neutral"
                              }
                            >
                              {session.user.role || "user"}
                            </Badge>
                            {session.isCurrent ? (
                              <Badge variant="success" dot>
                                This session
                              </Badge>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-slate-500">
                            {session.user.email} ·{" "}
                            {parseUserAgentLabel(session.userAgent)}
                          </p>
                        </div>

                        <span className="text-xs text-slate-500">
                          Signed in {formatRelativeTime(session.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="text-base font-semibold text-slate-900">
                    Quick actions
                  </h2>
                  <div className="mt-4 flex flex-col gap-2.5">
                    <Link
                      to="/admin/sessions"
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50"
                    >
                      <span>View &amp; end active sessions</span>
                      <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/admin/users"
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50"
                    >
                      <span>Manage users &amp; roles</span>
                      <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/dashboard"
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50"
                    >
                      <span>Open AI Demo Workspace</span>
                      <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
};
