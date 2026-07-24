import "../globals.css";

// Minimal root layout for the handful of non-locale /auth pages (the OAuth
// callback route itself needs no layout — only user-facing pages under here
// do, e.g. the error fallback below).
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full items-center justify-center bg-cloud text-ink">
        {children}
      </body>
    </html>
  );
}
