import type { ReactNode } from "react";

export function AdminCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  // overflow-x-auto so the wide data tables these cards hold scroll inside
  // the card at narrow widths instead of blowing out the whole page.
  return (
    <div className={`overflow-x-auto rounded-2xl border border-cloud/10 bg-cloud/5 p-6 ${className}`}>
      {children}
    </div>
  );
}

export function AdminField({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-body text-sm font-medium text-cloud/80">{label}</span>
      <input
        {...props}
        className="rounded-xl border border-cloud/20 bg-ink px-4 py-2.5 font-body text-sm text-cloud focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
      />
    </label>
  );
}

export function AdminSelect({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-body text-sm font-medium text-cloud/80">{label}</span>
      <select
        {...props}
        className="rounded-xl border border-cloud/20 bg-ink px-4 py-2.5 font-body text-sm text-cloud focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
      >
        {children}
      </select>
    </label>
  );
}

export function AdminTextarea({
  label,
  ...props
}: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-body text-sm font-medium text-cloud/80">{label}</span>
      <textarea
        {...props}
        className="rounded-xl border border-cloud/20 bg-ink px-4 py-2.5 font-body text-sm text-cloud focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
      />
    </label>
  );
}

export function AdminButton({
  variant = "primary",
  className = "",
  ...props
}: {
  variant?: "primary" | "secondary" | "danger";
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const variantClass =
    variant === "primary"
      ? "bg-marigold text-ink hover:bg-marigold/90"
      : variant === "danger"
        ? "bg-coral-deep text-white hover:bg-coral-deep/90"
        : "border border-cloud/20 text-cloud hover:bg-cloud/10";

  return (
    <button
      {...props}
      className={`rounded-full px-5 py-2.5 font-body text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variantClass} ${className}`}
    />
  );
}

export function AdminError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-coral-deep/20 px-3 py-2 text-sm font-medium text-coral-deep">
      {message}
    </p>
  );
}

export function AdminNotice({ message }: { message: string }) {
  return (
    <p className="rounded-lg bg-marigold/20 px-3 py-2 text-sm font-medium text-marigold">
      {message}
    </p>
  );
}
