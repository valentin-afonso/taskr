import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { deleteProject } from '#/features/projects/project.functions'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { useAction } from '#/lib/use-action'

// D-50: workspace owners and admins only. Everything in the project is deleted with it (D-22).
export function DeleteProjectCard({ projectRef }: { projectRef: ProjectRef }) {
  const navigate = useNavigate()
  const { run, pending, error } = useAction()
  const [confirmation, setConfirmation] = useState('')

  async function onDelete() {
    // No invalidate: the project route would reload and answer 404 before the navigation.
    const result = await run(() => deleteProject({ data: projectRef }), { invalidate: false })
    if (result) await navigate({ to: '/w/$workspace', params: { workspace: projectRef.workspace } })
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle>Delete project</CardTitle>
        <CardDescription>
          Deletes the project with all its tasks, versions, tags and columns. This cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="delete-confirmation">
            Type <span className="font-mono">{projectRef.project}</span> to confirm
          </Label>
          <Input
            id="delete-confirmation"
            value={confirmation}
            autoComplete="off"
            className="max-w-48 font-mono"
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </div>
        <FormError message={error} />
        <div>
          <Button
            variant="destructive"
            disabled={pending || confirmation !== projectRef.project}
            onClick={onDelete}
          >
            {pending ? 'Deleting…' : 'Delete project'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
