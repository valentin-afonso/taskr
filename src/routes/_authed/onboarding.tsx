import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'

import { AuthShell, FormError } from '#/components/auth-shell'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient, errorMessage } from '#/lib/auth-client'
import {
  parseInvitationId,
  slugify,
  workspaceNameSchema,
  workspaceSlugSchema,
} from '#/lib/workspace'
import { listMyWorkspaces } from '#/lib/workspace.functions'

// D-29: after sign-up, create a workspace or join one through an invitation link.
// No personal workspace is created automatically (R-29a).
export const Route = createFileRoute('/_authed/onboarding')({
  loader: () => listMyWorkspaces(),
  head: () => ({ meta: [{ title: 'Get started · Taskr' }] }),
  component: Onboarding,
})

function Onboarding() {
  const workspaces = Route.useLoaderData()

  return (
    <AuthShell
      title="Get started"
      description="Create a workspace for your team, or join one with an invitation link."
      footer={
        workspaces.length > 0 ? (
          <span>
            Your workspaces:{' '}
            {workspaces.map((w, i) => (
              <span key={w.id}>
                {i > 0 ? ', ' : null}
                <Link to="/w/$workspace" params={{ workspace: w.slug }} className="underline">
                  {w.name}
                </Link>
              </span>
            ))}
          </span>
        ) : null
      }
    >
      <div className="flex flex-col gap-8">
        <CreateWorkspaceForm />
        <div className="border-t" />
        <JoinWorkspaceForm />
      </div>
    </AuthShell>
  )
}

function CreateWorkspaceForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedName = workspaceNameSchema.safeParse(name)
    if (!parsedName.success) {
      setError('The name must be 2 to 64 characters long.')
      return
    }
    const parsedSlug = workspaceSlugSchema.safeParse(slug)
    if (!parsedSlug.success) {
      setError('The URL must be 3 to 48 lowercase letters, digits or hyphens.')
      return
    }
    setPending(true)
    setError(null)
    const { error } = await authClient.organization.create({
      name: parsedName.data,
      slug: parsedSlug.data,
    })
    if (error) {
      setPending(false)
      setError(
        error.status === 400 && /exist|taken/i.test(error.message ?? '')
          ? 'This URL is already taken.'
          : errorMessage(error, 'Could not create the workspace.'),
      )
      return
    }
    await router.invalidate()
    await router.navigate({ to: '/w/$workspace', params: { workspace: parsedSlug.data } })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h2 className="font-medium">Create a workspace</h2>
      <div className="flex flex-col gap-2">
        <Label htmlFor="workspace-name">Name</Label>
        <Input
          id="workspace-name"
          value={name}
          maxLength={64}
          required
          onChange={(e) => {
            setName(e.target.value)
            if (!slugEdited) setSlug(slugify(e.target.value))
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="workspace-slug">URL</Label>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <span>/w/</span>
          <Input
            id="workspace-slug"
            value={slug}
            maxLength={48}
            required
            onChange={(e) => {
              setSlugEdited(true)
              setSlug(e.target.value.toLowerCase())
            }}
          />
        </div>
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? 'Creating…' : 'Create workspace'}
      </Button>
    </form>
  )
}

function JoinWorkspaceForm() {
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
