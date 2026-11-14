import { useRouter } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient, errorMessage } from '#/features/auth/auth-client'
import { slugify } from '#/features/workspaces/workspace.rules'
import { workspaceNameSchema, workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

export function CreateWorkspaceForm() {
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
