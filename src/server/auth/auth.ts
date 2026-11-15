import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { anonymous, captcha, organization } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { hashPassword, verifyPassword } from '#/server/auth/password'
import { db } from '#/server/db/client'
import * as schema from '#/server/db/schema'

const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),

  user: {
    additionalFields: {
      // D-23: the viewer's time zone, read from the session by the grids and stats. Not settable through Better
      // Auth's endpoints (input: false): the profile server function validates and writes it.
      timezone: { type: 'string', required: false, input: false },
    },
  },

  // D-04: email + password only, no email verification. O-01 / D-36: no password reset in v1.
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    password: { hash: hashPassword, verify: verifyPassword },
  },

  // D-30: the in-memory store does not survive across Worker isolates (H-10), so limits live in Postgres.
  rateLimit: {
    enabled: true,
    storage: 'database',
  },

  advanced: {
    // Cloudflare sets the client IP in cf-connecting-ip; used as the rate limit key.
    ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] },
  },

  plugins: [
    // Workspaces = Better Auth organizations (D-02), roles owner / admin / member (D-09).
    organization({
      // D-10: invitations are shared as a copyable link. No email is sent: the UI shows the link.
      sendInvitationEmail: async () => {},
      invitationExpiresIn: SEVEN_DAYS_IN_SECONDS,
      // A demo visitor only has their sandbox (D-03): a workspace of their own would outlive the 24 h purge.
      allowUserToCreateOrganization: (user) => !user.isAnonymous,
    }),
    // Demo visitors (D-03). The demo server function (features/demo) checks Turnstile, signs the visitor in
    // through auth.api, then clones their sandbox. When a visitor signs up or signs in, the plugin deletes the
    // anonymous user, and a database trigger deletes their sandbox with them (O-02 → D-62: no conversion).
    anonymous({ generateName: () => 'Demo visitor' }),
    // D-30: Turnstile on sign-up and on the demo. Not on sign-in: P-18 was not validated. The captcha plugin only
    // guards HTTP requests: it makes /sign-in/anonymous unusable without a token, while the demo server function
    // (which checks the token itself) calls auth.api directly.
    captcha({
      provider: 'cloudflare-turnstile',
      secretKey: process.env.TURNSTILE_SECRET_KEY ?? '',
      endpoints: ['/sign-up/email', '/sign-in/anonymous'],
    }),
    // Must stay last: lets Better Auth set cookies from TanStack Start server functions.
    tanstackStartCookies(),
  ],
})
