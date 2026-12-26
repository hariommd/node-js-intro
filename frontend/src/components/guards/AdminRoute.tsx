import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldOff, ArrowLeft } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { AppShell } from "../layout/AppShell";
import { Spinner } from "../ui/Spinner";

export const AdminRoute = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Spinner label="Verifying admin access..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (!isAdmin) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg py-16 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200">
            <ShieldOff className="size-7" aria-hidden="true" />
          </div>
          <p className="mt-5 text-xs font-semibold tracking-wider text-rose-600 uppercase">
            403 · Admin Only
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Access restricted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Your account does not have administrator permissions to view{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              {location.pathname}
            </code>
            . All routes under{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              /admin/*
            </code>{" "}
            require the <strong>admin</strong> role.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to dashboard
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return <Outlet />;
};
