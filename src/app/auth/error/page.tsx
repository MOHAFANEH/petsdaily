import Link from "next/link";

export default function AuthErrorPage() {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-pine">
        Sign-in link expired or invalid
      </h1>
      <p className="mt-3 text-sm text-ink/70">
        Please try signing in again, or request a new link.
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-full bg-coral-deep px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
      >
        Back to PetsDaily
      </Link>
    </div>
  );
}
