import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { createProject } from '#/features/projects/project.functions'
import { suggestProjectKey } from '#/features/projects/project.rules'
import { createProjectSchema } from '#/features/projects/project.schemas'
import { useAction } from '#/lib/use-action'

// D-37: shown to workspace owners and admins only (the server checks it again).
export function CreateProjectForm({
  workspace,
  onCancel,
}: {
  workspace: string
  onCancel: () => void
}) {
  const navigate = useNavigate()
  const { run, pending, error, setError } = useAction()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [keyEdited, setKeyEdited] = useState(false)
  const [description, setDescription] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = createProjectSchema.safeParse({ key, name, description })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the form.')
      return
    }
    const result = await run(() => createProject({ data: { workspace, ...parsed.data } }), {
      invalidate: false,
    })
    if (result) {
      await navigate({
        to: '/w/$workspace/p/$project',
        params: { workspace, project: result.key },
      })
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="project-name">Name</Label>
          <Input
            id="project-name"
            value={name}
            maxLength={80}
            required
            autoFocus
            onChange={(e) => {
              setName(e.target.value)
              if (!keyEdited) setKey(suggestProjectKey(e.target.value))
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="project-key">Key</Label>
          <Input
            id="project-key"
            value={key}
            maxLength={6}
            required
            className="font-mono uppercase"
            aria-describedby="project-key-help"
            onChange={(e) => {
              setKeyEdited(true)
              setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
            }}
          />
        </div>
      </div>
      <p id="project-key-help" className="-mt-2 text-xs text-muted-foreground">
        The key prefixes task ids ({key || 'KEY'}-42) and URLs. It cannot be changed later.
      </p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="project-description">Description</Label>
        <Textarea
          id="project-description"
          value={description}
          maxLength={5000}
          rows={3}
          placeholder="What is this project about? Markdown is supported."
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Creating…' : 'Create project'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
