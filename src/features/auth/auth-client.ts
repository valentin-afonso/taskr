import { organizationClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({
  plugins: [organizationClient()],
})

// Better Auth client calls resolve to { data, error } instead of throwing.
export function errorMessage(error: { message?: string } | null | undefined, fallback: string) {
  return error?.message || fallback
}
