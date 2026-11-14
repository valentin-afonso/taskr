import { createFileRoute } from '@tanstack/react-router'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { InvitationPage } from '#/features/workspaces/components/invitation-page'
import { getInvitationDetails } from '#/features/workspaces/workspace.functions'

export const Route = createFileRoute('/invite/$id')({
  loader: async ({ params }) => {
    const user = await getCurrentUser()
    if (!user) return { user: null, invitation: null }
    const invitation = await getInvitationDetails({ data: { id: params.id } })
    return { user, invitation }
  },
  head: () => ({ meta: [{ title: 'Invitation · Taskr' }] }),
  component: InviteRoute,
})

function InviteRoute() {
  const { id } = Route.useParams()
  const { user, invitation } = Route.useLoaderData()
  return <InvitationPage id={id} user={user} invitation={invitation} />
}
