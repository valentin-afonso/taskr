// Demo sandbox rules (D-03, D-30, D-62): pure, shared by the client (banner) and the server (clone, purge).

// D-30 (BR-203): at most this many live sandboxes; the oldest goes when a new one is created.
export const MAX_SANDBOXES = 200

// D-03 (BR-201): a sandbox and its visitor are deleted by the hourly cron once they are this old.
export const SANDBOX_LIFETIME_MS = 24 * 60 * 60 * 1000

const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000

export function sandboxExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + SANDBOX_LIFETIME_MS)
}

// "in about 23 hours", "in 12 minutes", "soon". The cron runs hourly, so the deletion can come up to an hour
// later than this; the wording stays approximate on purpose.
export function describeTimeLeft(expiresAt: Date, now: Date): string {
  const left = expiresAt.getTime() - now.getTime()
  if (left < MINUTE) return 'soon'
  if (left < HOUR) {
    const minutes = Math.floor(left / MINUTE)
    return `in ${minutes} minute${minutes === 1 ? '' : 's'}`
  }
  const hours = Math.round(left / HOUR)
  return `in about ${hours} hour${hours === 1 ? '' : 's'}`
}
