import type { OtpProvider } from "./types";

export const mockOtpProvider: OtpProvider = {
  name: "mock",
  exposesCodeForDemo: true,
  async sendCode(phone, code) {
    console.log(`[mock-otp] SMS to ${phone}: your PetsDaily code is ${code}`);
  },
};
