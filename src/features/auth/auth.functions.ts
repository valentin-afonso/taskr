import { createServerFn } from '@tanstack/react-start'

import { readSession } from '#/server/auth/session'

// Public: only says who is signed in (used by route guards and the landing page).
export const getCurrentUser = createServerFn({ method: 'GET' }).handler(async () => {
  const session = await readSession()
  if (!session) return null
  const { id, name, email, timezone } = session.user
  // timezone: null until the browser has reported it (D-23, TimeZoneSync).
  return { id, name, email, timezone: timezone ?? null }
})

// Public: the Turnstile site key is a public value, read per request (Worker env).
export const getTurnstileSiteKey = createServerFn({ method: 'GET' }).handler(
  async () => process.env.TURNSTILE_SITE_KEY ?? '',
)
