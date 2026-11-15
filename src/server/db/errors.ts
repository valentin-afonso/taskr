// Postgres error codes, read through Drizzle's wrapper (DrizzleQueryError keeps the driver error in `cause`).
// https://www.postgresql.org/docs/current/errcodes-appendix.html
function postgresCode(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 5 && typeof current === 'object' && current !== null; depth++) {
    if (
      'code' in current &&
      typeof current.code === 'string' &&
      /^[0-9A-Z]{5}$/.test(current.code)
    ) {
      return current.code
    }
    current = 'cause' in current ? current.cause : undefined
  }
  return undefined
}

export function isUniqueViolation(error: unknown): boolean {
  return postgresCode(error) === '23505'
}

export function isForeignKeyViolation(error: unknown): boolean {
  return postgresCode(error) === '23503'
}
