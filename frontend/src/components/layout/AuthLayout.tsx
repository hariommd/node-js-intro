import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export const AuthLayout = ({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) => (
  <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-10">
    <div className="w-full max-w-md">
      <div className="mb-7 flex flex-col items-center text-center">
        <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <Sparkles className="size-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
      </div>

      <main className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        {children}
      </main>

      <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>
    </div>
  </div>
);
