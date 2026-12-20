import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

const NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || "").trim();

export const isNeonAuthConfigured = Boolean(NEON_AUTH_URL);

export const neonAuthClient = NEON_AUTH_URL
  ? createAuthClient(NEON_AUTH_URL, {
      adapter: BetterAuthReactAdapter(),
    })
  : null;
