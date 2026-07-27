export function BarChart({
  data,
  valueLabel,
}: {
  data: { label: string; value: number }[];
  valueLabel: (value: number) => string;
}) {
  const max = Math.max(1, ...data.map((point) => point.value));

  if (data.length === 0) {
    return <p className="font-body text-sm text-cloud/60">No data for this range.</p>;
  }

  return (
    <div className="flex h-48 items-stretch gap-1 overflow-x-auto">
      {data.map((point) => (
        <div key={point.label} className="flex h-full min-w-[28px] flex-1 flex-col items-center justify-end gap-1">
          <span className="font-body text-[10px] text-cloud/50">
            {point.value > 0 ? valueLabel(point.value) : ""}
          </span>
          <div
            className="w-full rounded-t bg-marigold"
            style={{ height: `${Math.max(2, (point.value / max) * 100)}%` }}
            title={`${point.label}: ${valueLabel(point.value)}`}
          />
          <span className="font-body text-[10px] text-cloud/50">{point.label}</span>
        </div>
      ))}
    </div>
  );
}
