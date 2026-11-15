import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { captcha, organization } from 'better-auth/plugins'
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
    }),
    // D-30: Turnstile on sign-up (the demo button comes in phase 9). Not on sign-in: P-18 was not validated.
    captcha({
      provider: 'cloudflare-turnstile',
      secretKey: process.env.TURNSTILE_SECRET_KEY ?? '',
      endpoints: ['/sign-up/email'],
    }),
    // Must stay last: lets Better Auth set cookies from TanStack Start server functions.
    tanstackStartCookies(),
  ],
})
