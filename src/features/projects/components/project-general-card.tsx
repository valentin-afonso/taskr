import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { type ProjectSummary, updateProject } from '#/features/projects/project.functions'
import { type ProjectRef, updateProjectSchema } from '#/features/projects/project.schemas'
import { useAction } from '#/lib/use-action'

export function ProjectGeneralCard({
  projectRef,
  project,
}: {
  projectRef: ProjectRef
  project: ProjectSummary
}) {
  const { run, pending, error, setError } = useAction()
  const [saved, setSaved] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(false)
    const form = new FormData(event.currentTarget)
    const parsed = updateProjectSchema.safeParse({
      name: form.get('name'),
      description: form.get('description'),
    })
    if (!parsed.success) {
      setError('The name must be 2 to 80 characters long.')
      return
    }
    if (await run(() => updateProject({ data: { ...projectRef, ...parsed.data } }))) setSaved(true)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>General</CardTitle>
        <CardDescription>
          Key <span className="font-mono">{project.key}</span>: it prefixes task ids and URLs, and
          cannot be changed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="settings-name">Name</Label>
            <Input
              id="settings-name"
              name="name"
              defaultValue={project.name}
              maxLength={80}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="settings-description">Description</Label>
            <Textarea
              id="settings-description"
              name="description"
              defaultValue={project.description}
              maxLength={5000}
              rows={4}
            />
          </div>
          <FormError message={error} />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save'}
            </Button>
            {saved ? (
              <span role="status" className="text-sm text-muted-foreground">
                Saved
              </span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
