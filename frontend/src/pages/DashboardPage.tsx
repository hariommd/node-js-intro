import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Clock,
  FileSearch,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { formatDateTime, formatRelativeTime } from "../lib/format";
import { AppShell } from "../components/layout/AppShell";
import { Badge } from "../components/ui/Badge";

const DEMO_SLOTS = [
  {
    title: "Streaming Chat Playground",
    description:
      "Connect an LLM provider behind /api/demos/chat with SSE streaming and Markdown output.",
    icon: Bot,
    tag: "Ready to wire",
    href: null as string | null,
  },
  {
    title: "RAG Document Search",
    description:
      "Upload PDFs under 1 MB, extract and index their text, and ask grounded questions with citations.",
    icon: FileSearch,
    tag: "Active",
    href: "/rag",
  },
  {
    title: "Prompt Evaluator",
    description:
      "Compare system prompts, temperatures, and model outputs side by side.",
    icon: Sparkles,
    tag: "Planned",
    href: null as string | null,
  },
];

export const DashboardPage = () => {
  const { user, session, isAdmin } = useAuth();

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Welcome back, {user?.name}
              </h1>
              <Badge variant={isAdmin ? "brand" : "neutral"}>
                {user?.role || "user"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Your workspace for launching and testing LLM &amp; AI demos.
            </p>
          </div>

          {isAdmin ? (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Open Admin Console
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>

        <section
          aria-label="Account and session details"
          className="grid gap-4 md:grid-cols-2"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <KeyRound className="size-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                Account profile
              </h2>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="truncate font-medium text-slate-900">
                  {user?.email}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Role</dt>
                <dd>
                  <Badge variant={isAdmin ? "brand" : "neutral"}>
                    {user?.role || "user"}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Age</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {user?.age}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Clock className="size-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Current session
                </h2>
                <Badge variant="success" dot>
                  Active
                </Badge>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Signed in</dt>
                <dd className="font-medium text-slate-900">
                  {session ? formatRelativeTime(session.createdAt) : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Expires</dt>
                <dd className="font-medium text-slate-900">
                  {session ? formatDateTime(session.expiresAt) : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Session ID</dt>
                <dd className="truncate font-mono text-xs text-slate-600">
                  {session?.id || "—"}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section aria-labelledby="ai-demos-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="ai-demos-heading"
              className="text-base font-semibold text-slate-900"
            >
              AI Demo Workspace
            </h2>
            <span className="text-xs text-slate-500">
              Add new demos under{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                frontend/src/pages/
              </code>
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {DEMO_SLOTS.map((slot) => {
              const Icon = slot.icon;
              return (
                <article
                  key={slot.title}
                  className={`flex flex-col rounded-2xl border p-5 ${
                    slot.href
                      ? "border-indigo-200 bg-white shadow-xs"
                      : "border-dashed border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex size-9 items-center justify-center rounded-xl ${
                        slot.href
                          ? "bg-indigo-50 text-indigo-600"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <Badge variant={slot.href ? "success" : "neutral"}>
                      {slot.tag}
                    </Badge>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-slate-900">
                    {slot.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">
                    {slot.description}
                  </p>
                  {slot.href ? (
                    <Link
                      to={slot.href}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <span>Open RAG Documents</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
