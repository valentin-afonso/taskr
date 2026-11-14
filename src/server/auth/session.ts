// Reads the Better Auth session of the current request. Server only: it throws if called from the client.
import { createServerOnlyFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'

import { auth } from '#/server/auth/auth'

export const readSession = createServerOnlyFn(() =>
  auth.api.getSession({ headers: getRequestHeaders() }),
)
