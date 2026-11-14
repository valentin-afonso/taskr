import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { AuthShell, FormError } from '#/components/auth-shell'
import { Button } from '#/components/ui/button'
import { authClient, errorMessage } from '#/lib/auth-client'
import { getCurrentUser, getInvitationDetails } from '#/lib/workspace.functions'

// D-10 / D-29: an invitee opens the link, signs up or signs in if needed, then joins the workspace directly.
export const Route = createFileRoute('/invite/$id')({
  loader: async ({ params }) => {
    const user = await getCurrentUser()
    if (!user) return { user: null, invitation: null }
    const invitation = await getInvitationDetails({ data: { id: params.id } })
    return { user, invitation }
  },
  head: () => ({ meta: [{ title: 'Invitation · Taskr' }] }),
  component: InvitePage,
})

function InvitePage() {
  const { id } = Route.useParams()
  const { user, invitation } = Route.useLoaderData()
  const back = `/invite/${id}`

  if (!user || !invitation) {
    return (
      <AuthShell
        title="You've been invited to Taskr"
        description="Create an account or sign in with the email address this invitation was sent to."
      >
        <div className="flex flex-col gap-3">
          <Button asChild>
            <Link to="/sign-up" search={{ redirect: back }}>
              Create an account
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/sign-in" search={{ redirect: back }}>
              Sign in
            </Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  if (invitation.status === 'wrong-recipient') {
    return (
      <AuthShell
        title="This invitation is for someone else"
        description={`You are signed in as ${user.email}. Sign in with the email address the invitation was sent to.`}
      >
        <SignOutAndRetry back={back} />
      </AuthShell>
    )
  }

  if (invitation.status === 'invalid') {
    return (
      <AuthShell
        title="Invitation not available"
        description="This link has expired, was revoked, or was already used. Ask the workspace admin for a new one."
      >
        <Button asChild variant="outline" className="w-full">
          <Link to="/w">Go to my workspaces</Link>
        </Button>
      </AuthShell>
    )
  }

  return <AcceptInvitation id={id} invitation={invitation} />
}

function AcceptInvitation({
  id,
  invitation,
}: {
  id: string
  invitation: { workspaceName: string; workspaceSlug: string; role: string; inviterEmail: string }
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function accept() {
    setPending(true)
    setError(null)
    const { error } = await authClient.organization.acceptInvitation({ invitationId: id })
    if (error) {
      setPending(false)
      setError(errorMessage(error, 'Could not accept the invitation.'))
      return
    }
    await router.invalidate()
    await router.navigate({
      to: '/w/$workspace',
      params: { workspace: invitation.workspaceSlug },
    })
  }

  async function decline() {
    setPending(true)
    await authClient.organization.rejectInvitation({ invitationId: id })
    await router.navigate({ to: '/w' })
  }

  return (
    <AuthShell
      title={`Join ${invitation.workspaceName}`}
      description={`${invitation.inviterEmail} invited you as ${invitation.role}.`}
    >
      <div className="flex flex-col gap-3">
        <FormError message={error} />
        <Button onClick={accept} disabled={pending}>
          {pending ? 'Joining…' : 'Join workspace'}
        </Button>
        <Button variant="ghost" onClick={decline} disabled={pending}>
          Decline
        </Button>
      </div>
    </AuthShell>
  )
}

function SignOutAndRetry({ back }: { back: string }) {
  const router = useRouter()
  return (
    <Button
      variant="outline"
      className="w-full"
      onClick={async () => {
        await authClient.signOut()
        await router.invalidate()
        await router.navigate({ to: '/sign-in', search: { redirect: back } })
      }}
    >
      Sign out and use another account
    </Button>
  )
}
