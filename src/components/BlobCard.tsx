import type { ReactNode } from "react";

export function BlobCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`blob-card bg-white shadow-sm ring-1 ring-pine/5 ${className}`}>
      {children}
    </div>
  );
}
