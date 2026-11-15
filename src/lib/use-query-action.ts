import { type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

import { type Failure, isFailure } from '#/lib/action-result'

export const genericError = 'Something went wrong. Try again.'

// Counterpart of useAction for pages that read their data with TanStack Query: runs a server function, shows the
// user-facing error of an expected failure (a generic message for a thrown error), then invalidates the given
// queries, also after a failure (it often means the data changed meanwhile). Returns null on failure.
// `run` is stable across renders, so it can be used in memoized table columns.
export function useQueryAction() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (call: () => Promise<unknown>) => call(),
  })

  const run = useCallback(
    async <T>(
      call: () => Promise<T>,
      invalidate: QueryKey[] = [],
    ): Promise<Exclude<T, Failure> | null> => {
      setError(null)
      try {
        const result = (await mutateAsync(call)) as T
        if (isFailure(result)) {
          setError(result.error)
          return null
        }
        return result as Exclude<T, Failure>
      } catch {
        setError(genericError)
        return null
      } finally {
        await Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
      }
    },
    [mutateAsync, queryClient],
  )

  return { run, pending: isPending, error, setError }
}
