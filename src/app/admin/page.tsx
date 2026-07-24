export default function AdminHome() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <p className="font-body text-sm font-semibold uppercase tracking-wide text-marigold">
        PetsDaily Admin
      </p>
      <h1 className="max-w-md font-body text-2xl font-bold text-cloud">
        Back-office panel — auth &amp; product management land in Phase 5
      </h1>
      <p className="max-w-sm text-sm text-cloud/70">
        This route group is isolated from the storefront on purpose: separate
        layout, separate auth context, ready to be served from
        admin.petsdailys.com in production.
      </p>
    </div>
  );
}
