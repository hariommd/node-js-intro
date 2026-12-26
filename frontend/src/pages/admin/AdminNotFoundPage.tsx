import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";

export const AdminNotFoundPage = () => {
  const location = useLocation();

  return (
    <AppShell>
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
          Admin · 404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Admin route not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          There is no admin page at{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            {location.pathname}
          </code>
          .
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Admin overview
          </Link>
        </div>
      </div>
    </AppShell>
  );
};
