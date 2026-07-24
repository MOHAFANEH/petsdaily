import type { ReactNode } from "react";
import { BlobCard } from "@/components/BlobCard";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <BlobCard className="p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-pine">{title}</h1>
        <div className="mt-6 flex flex-col gap-4">{children}</div>
      </BlobCard>
    </div>
  );
}

export function AuthField({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-body text-sm font-medium text-ink">{label}</span>
      <input
        {...props}
        className="rounded-xl border border-pine/20 bg-white px-4 py-2.5 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      />
    </label>
  );
}

export function AuthSubmitButton({
  children,
  ...props
}: { children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      type="submit"
      className="rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
    >
      {children}
    </button>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-coral-deep/10 px-3 py-2 text-sm font-medium text-coral-deep">
      {message}
    </p>
  );
}

export function AuthNotice({ message }: { message: string }) {
  return (
    <p className="rounded-lg bg-mist px-3 py-2 text-sm font-medium text-pine">{message}</p>
  );
}
