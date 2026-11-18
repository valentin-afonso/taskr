import { Link } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { ActivitySparkline } from '#/features/activity/components/activity-sparkline'
import { CreateProjectForm } from '#/features/projects/components/create-project-form'
import { ProjectKeyBadge, VersionBadge } from '#/features/projects/components/project-key-badge'
import type { ProjectListItem } from '#/features/projects/project.functions'
import { canCreateProject } from '#/features/projects/project.rules'

// Projects of the workspace the viewer can see (BR-003, BR-004).
export function ProjectListPage({
  workspace,
  myRole,
  projects,
}: {
  workspace: string
  myRole: string
  projects: ProjectListItem[]
}) {
  const canCreate = canCreateProject(myRole)
  const [creating, setCreating] = useState(false)

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Projects</h1>
        {canCreate && !creating ? (
          <Button onClick={() => setCreating(true)}>
            <PlusIcon />
            New project
          </Button>
        ) : null}
      </div>

      {creating ? (
        <Card>
          <CardHeader>
            <CardTitle>New project</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateProjectForm workspace={workspace} onCancel={() => setCreating(false)} />
          </CardContent>
        </Card>
      ) : null}

      {projects.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                to="/w/$workspace/p/$project"
                params={{ workspace, project: p.key }}
                className="group flex h-full flex-col gap-2 rounded-lg border bg-card p-4 text-foreground no-underline transition-colors hover:border-foreground active:border-foreground active:bg-sunken"
              >
                <div className="flex items-center gap-2">
                  <ProjectKeyBadge projectKey={p.key} />
                  <span className="truncate font-semibold">{p.name}</span>
                  {p.latestRelease ? (
                    <span className="ml-auto">
                      <VersionBadge name={p.latestRelease} />
                    </span>
                  ) : null}
                </div>
                {p.description ? (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                ) : null}
                <ActivitySparkline weeks={p.activity} className="mt-auto pt-3" />
              </Link>
            </li>
          ))}
        </ul>
      ) : creating ? null : (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No projects yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {canCreate
              ? 'Create the first project of this workspace.'
              : 'Projects you are added to will show up here.'}
          </p>
        </div>
      )}
    </section>
  )
}
