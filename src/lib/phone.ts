// Normalizes a Jordanian phone number (as customers naturally type it —
// "0791234567", "791234567", "+962791234567") into the E.164 format Supabase
// requires ("962791234567" — no leading zero, no "+"). Returns null if the
// result isn't a plausible phone number at all.
export function normalizeJordanPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  if (!digits) return null;

  let national: string;
  if (digits.startsWith("962")) {
    national = digits.slice(3);
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else {
    national = digits;
  }

  if (!/^\d{8,9}$/.test(national)) return null;

  return `962${national}`;
}
