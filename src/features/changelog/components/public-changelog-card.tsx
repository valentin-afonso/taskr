import { ExternalLinkIcon } from 'lucide-react'
import { useId } from 'react'

import { FormError } from '#/components/form-error'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { setChangelogPublic } from '#/features/changelog/changelog.functions'
import { publicChangelogPath } from '#/features/changelog/changelog.rules'
import type { ProjectSummary } from '#/features/projects/project.functions'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { CopyButton } from '#/features/workspaces/components/copy-link'
import { useAction } from '#/lib/use-action'

// Project setting (D-15, BR-124): the changelog can be read without an account. Off by default.
export function PublicChangelogCard({
  projectRef,
  project,
}: {
  projectRef: ProjectRef
  project: ProjectSummary
}) {
  const { run, pending, error } = useAction()
  const id = useId()
  const path = publicChangelogPath(projectRef.workspace, project.key)
  // Absolute link for the clipboard; only used on click, so the server value never shows.
  const url = typeof window === 'undefined' ? path : new URL(path, window.location.origin).href

  return (
    <Card>
      <CardHeader>
        <CardTitle>Public changelog</CardTitle>
        <CardDescription>
          Anyone with the link can read the released versions, their notes and their done features,
          bug fixes and performance tasks. Planned versions stay private.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Switch
            id={id}
            checked={project.changelogPublic}
            disabled={pending}
            onCheckedChange={(checked) =>
              run(() => setChangelogPublic({ data: { ...projectRef, isPublic: checked } }))
            }
          />
          <Label htmlFor={id}>Make the changelog public</Label>
        </div>
        {project.changelogPublic ? (
          <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/40 p-3 text-sm">
            <a
              href={path}
              target="_blank"
              rel="noopener"
              className="inline-flex min-w-0 items-center gap-1 font-mono break-all underline underline-offset-2"
            >
              {path}
              <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden />
            </a>
            <CopyButton url={url} />
          </div>
        ) : null}
        <FormError message={error} />
      </CardContent>
    </Card>
  )
}
