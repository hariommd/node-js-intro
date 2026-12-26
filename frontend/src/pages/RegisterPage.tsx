import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import { AuthLayout } from "../components/layout/AuthLayout";
import { FormField } from "../components/ui/FormField";
import { Button } from "../components/ui/Button";

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const parsedAge = Number(age);
    if (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 150) {
      setSubmitError("Please enter a valid age between 0 and 150.");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await register({
        name: name.trim(),
        email: email.trim(),
        age: parsedAge,
        password,
      });
      navigate(user.role === "admin" ? "/admin" : "/dashboard", {
        replace: true,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(
          error.errors?.length
            ? `${error.message}: ${error.errors.join(", ")}`
            : error.message
        );
      } else {
        setSubmitError("Unable to create your account right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="New accounts start with the standard user role."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-indigo-600 hover:text-indigo-700"
          >
            Sign in
          </Link>
        </>
      }
    >
      {submitError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          id="register-name"
          name="name"
          label="Full name"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          placeholder="Aarav Sharma"
          hint="Use 2 to 100 characters."
          required
          minLength={2}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          errorMessage="Enter a name between 2 and 100 characters."
        />

        <FormField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="you@example.com"
          hint="Format: you@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          errorMessage="Enter an email address in the format you@example.com."
        />

        <FormField
          id="register-age"
          name="age"
          label="Age"
          type="number"
          inputMode="numeric"
          enterKeyHint="next"
          placeholder="24"
          hint="Must be between 0 and 150."
          required
          min={0}
          max={150}
          step={1}
          value={age}
          onChange={(e) => setAge(e.target.value)}
          errorMessage="Enter a whole number between 0 and 150."
        />

        <FormField
          id="register-password"
          name="new-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          enterKeyHint="done"
          placeholder="At least 6 characters"
          hint="Minimum 6 characters (max 72 bytes)."
          required
          minLength={6}
          maxLength={72}
          showPasswordToggle
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errorMessage="Password must be between 6 and 72 characters."
        />

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="mt-2 w-full"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
};
