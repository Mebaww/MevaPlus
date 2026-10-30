/**
 * Demo mode.
 *
 * When `NEXT_PUBLIC_DEMO_MODE=1` is present at build time:
 *  - the login page offers a one-click demo session,
 *  - the shared demo credentials are shown on that page,
 *  - the owner sidebar links to the waiter / kitchen / cashier workspaces,
 *  - public sign-up is disabled so visitors cannot create accounts.
 *
 * Production builds never set this flag, so all of the above stays dormant.
 *
 * These values are intentionally public: the demo account is meant to be
 * shared with prospective clients. Point them at the account created by
 * `seed.mjs` (SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD).
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

export const DEMO_EMAIL =
  process.env.NEXT_PUBLIC_DEMO_EMAIL?.trim() || "demo@mevaplus.local";

export const DEMO_PASSWORD =
  process.env.NEXT_PUBLIC_DEMO_PASSWORD || "Demo1234!";
