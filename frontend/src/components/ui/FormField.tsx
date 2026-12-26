import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: ReactNode;
  errorMessage: string;
  showPasswordToggle?: boolean;
  skipValidBorder?: boolean;
}

export const FormField = ({
  id,
  label,
  hint,
  errorMessage,
  type = "text",
  showPasswordToggle = false,
  skipValidBorder = false,
  className = "",
  ...inputProps
}: FormFieldProps) => {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = `${id}-error`;
  const effectiveType =
    showPasswordToggle && type === "password"
      ? passwordVisible
        ? "text"
        : "password"
      : type;

  return (
    <div className="field-group flex flex-col">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>

      {hint ? (
        <span id={hintId} className="field-rules mt-0.5 mb-1.5 text-xs text-slate-500">
          {hint}
        </span>
      ) : (
        <span className="mt-1" />
      )}

      <div className="relative">
        <input
          id={id}
          type={effectiveType}
          aria-invalid="false"
          aria-describedby={hintId}
          data-error={errorId}
          data-skip-valid={skipValidBorder ? "true" : undefined}
          className={`block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-600 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-600/25 ${
            showPasswordToggle ? "pr-10" : ""
          } ${className}`}
          {...inputProps}
        />

        {showPasswordToggle && type === "password" ? (
          <button
            type="button"
            onClick={() => setPasswordVisible((prev) => !prev)}
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-pressed={passwordVisible}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600 rounded-r-lg"
          >
            {passwordVisible ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <div
        id={errorId}
        className="field-error-msg mt-1.5 items-start gap-1.5 text-xs font-medium text-rose-600"
      >
        <span role="img" aria-label="Error" className="mt-px shrink-0">
          <AlertCircle className="size-3.5" aria-hidden="true" />
        </span>
        <span>{errorMessage}</span>
      </div>
    </div>
  );
};
