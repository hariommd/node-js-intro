import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const NotFoundPage = () => {
  const { isAuthenticated, isAdmin } = useAuth();
  const target = !isAuthenticated ? "/login" : isAdmin ? "/admin" : "/dashboard";
  const label = !isAuthenticated
    ? "Go to sign in"
    : isAdmin
      ? "Back to Admin console"
      : "Back to dashboard";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
        404 · Not Found
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        The page you requested doesn&apos;t exist or may have moved.
      </p>
      <Link
        to={target}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {label}
      </Link>
    </div>
  );
};
