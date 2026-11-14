import { useRouter } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { parseInvitationId } from '#/features/workspaces/workspace.rules'

export function JoinWorkspaceForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const link = String(new FormData(event.currentTarget).get('link') ?? '')
    const id = parseInvitationId(link)
    if (!id) {
      setError('Paste the invitation link you received.')
      return
    }
    await router.navigate({ to: '/invite/$id', params: { id } })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h2 className="font-medium">Join a workspace</h2>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-link">Invitation link</Label>
        <Input id="invite-link" name="link" placeholder="https://…/invite/…" required />
      </div>
      <FormError message={error} />
      <Button type="submit" variant="outline">
        Continue
      </Button>
    </form>
  )
}
