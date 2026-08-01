import type { Dictionary } from "@/lib/i18n";

export const AGE_RANGES = [
  "under_18",
  "18_24",
  "25_34",
  "35_44",
  "45_54",
  "55_plus",
] as const;

export function ageRangeLabel(t: Dictionary["account"], value: string): string {
  return (
    ({
      under_18: t.under18,
      "18_24": t.age18to24,
      "25_34": t.age25to34,
      "35_44": t.age35to44,
      "45_54": t.age45to54,
      "55_plus": t.age55plus,
    }) as Record<string, string>
  )[value] ?? value;
}
