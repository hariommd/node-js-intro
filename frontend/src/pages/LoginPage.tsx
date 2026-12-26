import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import { AuthLayout } from "../components/layout/AuthLayout";
import { FormField } from "../components/ui/FormField";
import { Button } from "../components/ui/Button";

interface LocationState {
  from?: string;
}

export const LoginPage = () => {
  const { login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    clearSessionExpiredMessage();
    setIsSubmitting(true);

    try {
      const user = await login({ email: email.trim(), password });
      const requested = state?.from;
      const safeTarget =
        requested && requested.startsWith("/") && !requested.startsWith("//")
          ? requested
          : null;

      if (safeTarget && (!safeTarget.startsWith("/admin") || user.role === "admin")) {
        navigate(safeTarget, { replace: true });
      } else {
        navigate(user.role === "admin" ? "/admin" : "/dashboard", {
          replace: true,
        });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError("Unable to sign in right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const bannerMessage = submitError || sessionExpiredMessage;

  return (
    <AuthLayout
      title="Sign in to AI Lab"
      subtitle="Access your dashboard and role-based AI demo workspace."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            to="/register"
            className="font-medium text-indigo-600 hover:text-indigo-700"
          >
            Create account
          </Link>
        </>
      }
    >
      {bannerMessage ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{bannerMessage}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          id="login-email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="you@example.com"
          required
          skipValidBorder
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          errorMessage="Enter a valid email address in the format you@example.com."
        />

        <FormField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          enterKeyHint="done"
          placeholder="Enter your password"
          required
          skipValidBorder
          showPasswordToggle
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errorMessage="Enter your password to sign in."
        />

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="mt-2 w-full"
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthLayout>
  );
};
