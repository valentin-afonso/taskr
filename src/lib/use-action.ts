import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { type Failure, isFailure } from '#/lib/action-result'

const genericError = 'Something went wrong. Try again.'

// Runs a server function from a form or a button: pending state, user-facing error, then reloads the route data
// (router.invalidate) so the page shows the change. Returns null on failure.
export function useAction() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(
    call: () => Promise<T>,
    options: { invalidate?: boolean } = {},
  ): Promise<Exclude<T, Failure> | null> {
    setPending(true)
    setError(null)
    try {
      const result = await call()
      if (isFailure(result)) {
        setError(result.error)
        return null
      }
      if (options.invalidate !== false) await router.invalidate()
      return result as Exclude<T, Failure>
    } catch {
      setError(genericError)
      return null
    } finally {
      setPending(false)
    }
  }

  return { run, pending, error, setError }
}
