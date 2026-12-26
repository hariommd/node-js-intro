import type { ReactNode } from "react";

type BadgeVariant = "neutral" | "brand" | "success" | "danger" | "warning";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  danger: "bg-rose-50 text-rose-700 ring-rose-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
};

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

export const Badge = ({
  children,
  variant = "neutral",
  dot = false,
  className = "",
}: BadgeProps) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {dot ? (
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${
          variant === "success"
            ? "bg-emerald-500"
            : variant === "danger"
              ? "bg-rose-500"
              : variant === "brand"
                ? "bg-indigo-500"
                : variant === "warning"
                  ? "bg-amber-500"
                  : "bg-slate-400"
        }`}
      />
    ) : null}
    {children}
  </span>
);
