const paw = (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
    <ellipse cx="12" cy="15.5" rx="5.5" ry="4.5" />
    <ellipse cx="5.5" cy="9" rx="2" ry="2.6" />
    <ellipse cx="10.2" cy="5.5" rx="2" ry="2.6" />
    <ellipse cx="14.8" cy="5.5" rx="2" ry="2.6" />
    <ellipse cx="18.5" cy="9" rx="2" ry="2.6" />
  </svg>
);

export function PawTrail() {
  return (
    <div
      aria-hidden="true"
      className="paw-trail flex items-center justify-center gap-6 opacity-70 [&>*:nth-child(odd)]:-translate-y-2"
    >
      {Array.from({ length: 7 }).map((_, i) => (
        <span key={i}>{paw}</span>
      ))}
    </div>
  );
}
