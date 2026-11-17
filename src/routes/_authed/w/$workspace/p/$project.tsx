import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { ProjectHeader } from '#/features/projects/components/project-header'
import { ProjectOutlet } from '#/features/projects/components/project-outlet'
import { ProjectLayoutSkeleton } from '#/features/projects/components/project-skeletons'
import { getProject } from '#/features/projects/project.functions'
import { projectKeySchema } from '#/features/projects/project.schemas'

// Every project page: /w/$workspace/p/$project/… (D-29, D-47). A project the viewer cannot see answers 404 (D-48).
export const Route = createFileRoute('/_authed/w/$workspace/p/$project')({
  loader: async ({ params }) => {
    if (!projectKeySchema.safeParse(params.project).success) throw notFound()
    const project = await getProject({
      data: { workspace: params.workspace, project: params.project },
    })
    return { project }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.project.name} · Taskr` : 'Taskr' }],
  }),
  pendingComponent: ProjectLayoutSkeleton,
  component: ProjectLayout,
  notFoundComponent: ProjectNotFound,
})

function ProjectLayout() {
  const { project } = Route.useLoaderData()
  const { workspace } = Route.useParams()
  return (
    <div className="flex flex-col gap-8">
      <ProjectHeader workspace={workspace} project={project} />
      <ProjectOutlet tasksPath={`/w/${workspace}/p/${project.key}/tasks`} />
    </div>
  )
}

function ProjectNotFound() {
  const { workspace } = Route.useParams()
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">Project not found</h1>
      <p className="text-sm text-muted-foreground">
        It does not exist, or you are not a member of it.
      </p>
      <Link to="/w/$workspace" params={{ workspace }} className="text-sm underline">
        Back to projects
      </Link>
    </div>
  )
}
