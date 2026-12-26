interface SpinnerProps {
  label?: string;
  size?: "sm" | "md";
}

export const Spinner = ({ label = "Loading...", size = "md" }: SpinnerProps) => (
  <span className="inline-flex items-center gap-2 text-sm text-slate-600" role="status">
    <span
      aria-hidden="true"
      className={`animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600 ${
        size === "sm" ? "size-4" : "size-5"
      }`}
    />
    <span className="sr-only">{label}</span>
  </span>
);
