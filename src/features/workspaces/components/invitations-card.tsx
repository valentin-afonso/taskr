import { useRouter } from '@tanstack/react-router'
import { type FormEvent, useEffect, useState } from 'react'
import { z } from 'zod'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient, errorMessage } from '#/features/auth/auth-client'
import { CopyButton, CopyLink } from '#/features/workspaces/components/copy-link'
import { invitableRoles } from '#/features/workspaces/workspace.rules'

type Invitation = { id: string; email: string; role: string | null; expiresAt: Date | string }

// The origin is only known in the browser (the page is server-rendered first).
function useInvitationUrl() {
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  return (id: string) => `${origin}/invite/${id}`
}

// D-10: invitation links are copied and shared by the admin; no email is sent.
// Better Auth binds each invitation to an email: the invitee must sign in with that address.
export function InvitationsCard({
  workspaceId,
  invitations,
}: {
  workspaceId: string
  invitations: Invitation[]
}) {
  const router = useRouter()
  const invitationUrl = useInvitationUrl()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [created, setCreated] = useState<string | null>(null)

  async function onInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const email = z.email().safeParse(String(form.get('email') ?? '').trim())
    const role = z.enum(invitableRoles).safeParse(form.get('role'))
    if (!email.success || !role.success) {
      setError('Enter a valid email address.')
      return
    }
    setPending(true)
    setError(null)
    const { data, error } = await authClient.organization.inviteMember({
      organizationId: workspaceId,
      email: email.data,
      role: role.data,
    })
    setPending(false)
    if (error || !data) {
      setError(errorMessage(error, 'Could not create the invitation.'))
      return
    }
    formElement.reset()
    setCreated(data.id)
    await router.invalidate()
  }

  async function onRevoke(invitationId: string) {
    const { error } = await authClient.organization.cancelInvitation({ invitationId })
    if (error) {
      setError(errorMessage(error, 'Could not revoke the invitation.'))
      return
    }
    if (created === invitationId) setCreated(null)
    await router.invalidate()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invitations</CardTitle>
        <CardDescription>
          Create a link for a teammate and send it yourself. It expires after 7 days and only works
          for the email address you enter.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form onSubmit={onInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" name="email" type="email" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-role">Role</Label>
            <select
              id="invite-role"
              name="role"
              defaultValue="member"
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              {invitableRoles.map((role) => (
                <option key={role} value={role} className="capitalize">
                  {role}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? 'Creating…' : 'Create link'}
          </Button>
        </form>
        <FormError message={error} />
        {created ? <CopyLink label="New invitation link" url={invitationUrl(created)} /> : null}
        {invitations.length > 0 ? (
          <ul className="divide-y">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.email}</p>
                  <p className="text-sm text-muted-foreground">
                    <span className="capitalize">{i.role ?? 'member'}</span> · expires{' '}
                    {new Date(i.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <CopyButton url={invitationUrl(i.id)} />
                  <Button variant="ghost" size="sm" onClick={() => onRevoke(i.id)}>
                    Revoke
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No pending invitations.</p>
        )}
      </CardContent>
    </Card>
  )
}
