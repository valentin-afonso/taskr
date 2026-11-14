import { createFileRoute, redirect } from '@tanstack/react-router'

import { listMyWorkspaces } from '#/features/workspaces/workspace.functions'

// Entry point after sign-in: first workspace, or onboarding when the user has none (D-29).
export const Route = createFileRoute('/_authed/w/')({
  loader: async () => {
    const [first] = await listMyWorkspaces()
    if (!first) throw redirect({ to: '/onboarding' })
    throw redirect({ to: '/w/$workspace', params: { workspace: first.slug } })
  },
})
