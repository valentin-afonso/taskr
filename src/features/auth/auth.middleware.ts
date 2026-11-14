// Server function middleware. Every server function that touches private data enforces auth itself:
// route guards (beforeLoad) are only navigation UX.
//
// A middleware is isomorphic: server functions keep a reference to it in the client bundle and only its
// .server() body is compiled out. So this file must not live in a server/ folder (import protection, D-40).
import { createMiddleware } from '@tanstack/react-start'

import { readSession } from '#/server/auth/session'

export const authMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const session = await readSession()
  if (!session) throw new Error('Unauthorized')
  return next({ context: { session } })
})
