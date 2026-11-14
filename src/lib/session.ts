// Session helpers. Every server function that touches private data enforces auth itself:
// route guards (beforeLoad) are only navigation UX.
import { createMiddleware, createServerOnlyFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'

import { auth } from '#/lib/auth'

export const readSession = createServerOnlyFn(() =>
  auth.api.getSession({ headers: getRequestHeaders() }),
)

export const authMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const session = await readSession()
  if (!session) throw new Error('Unauthorized')
  return next({ context: { session } })
})
