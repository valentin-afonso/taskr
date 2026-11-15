// Result of a mutation whose failure is expected (a key already taken, a rule refused): the message is meant for
// the user. Unexpected errors are thrown instead, and the UI shows a generic message for them (a thrown error can
// carry database details that must not reach the page).
export type Failure = { ok: false; error: string }

export function fail(error: string): Failure {
  return { ok: false, error }
}

export function isFailure(value: unknown): value is Failure {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ok' in value &&
    value.ok === false &&
    'error' in value &&
    typeof value.error === 'string'
  )
}
