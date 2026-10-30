/**
 * Demo mode.
 *
 * Enabled by default on the demo branch. Set `NEXT_PUBLIC_DEMO_MODE=0` or `false`
 * to disable:
 *  - the login page offers a one-click demo session,
 *  - the shared demo credentials are shown on that page,
 *  - the owner sidebar links to the waiter / kitchen / cashier workspaces,
 *  - public sign-up is disabled so visitors cannot create accounts.
 *
 * These values are intentionally public: the demo account is meant to be
 * shared with prospective clients. Point them at the account created by
 * `seed.mjs` (SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD).
 */
export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE !== "0" &&
  process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export const DEMO_EMAIL =
  process.env.NEXT_PUBLIC_DEMO_EMAIL?.trim() || "demo@meva.work";

export const DEMO_PASSWORD =
  process.env.NEXT_PUBLIC_DEMO_PASSWORD || "Demo1234!";
