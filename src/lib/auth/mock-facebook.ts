// ============================================================
// MOCK Facebook sign-in — DEMO PATH, not a real OAuth provider.
//
// Same idea as the mock OTP adapter: it lets the full "Continue with
// Facebook" flow be demoed without registering a real Meta app or putting a
// Facebook App ID/secret in the Supabase dashboard. It fabricates a fixed
// profile and creates/signs into a normal Supabase email user.
//
// TO SWAP FOR THE REAL PROVIDER LATER:
//   1. Enable Facebook in Supabase Dashboard -> Authentication -> Providers
//      (App ID + secret, redirect URI .../auth/v1/callback).
//   2. In OAuthButtons.tsx, point the Facebook button back at
//      supabase.auth.signInWithOAuth({ provider: "facebook" }) — exactly
//      like the Google button already does.
//   3. Delete this file and src/app/api/auth/mock-facebook/route.ts.
// Nothing else depends on the mock.
// ============================================================

export interface MockFacebookProfile {
  email: string;
  fullName: string;
  avatarUrl: string;
}

// A single, consistent fake "Facebook account" so repeated demo logins land
// on the same user (and the same cart, order history, etc.).
export const MOCK_FACEBOOK_PROFILE: MockFacebookProfile = {
  email: "layla.facebook.demo@petsdaily.test",
  fullName: "Layla Al-Masri",
  avatarUrl: "https://petsdaily.test/demo-avatar-layla.png",
};

// Fixed password used only to sign the demo user in after the admin API
// creates them. A real Facebook user never has a password — this exists
// solely so the mock can reuse the standard email+password sign-in path.
export const MOCK_FACEBOOK_PASSWORD = "mock-facebook-demo-password-do-not-use-in-prod";
