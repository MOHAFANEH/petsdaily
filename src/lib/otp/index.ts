import { mockOtpProvider } from "./mock-provider";
import type { OtpProvider } from "./types";

// Swap this line for a real adapter (e.g. `twilioOtpProvider`) once a vendor
// is chosen — nothing else in the auth flow needs to change.
export const otpProvider: OtpProvider = mockOtpProvider;

export type { OtpProvider };
