import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { preloadGanttView, TasksPage } from '#/features/tasks/components/tasks-page'
import {
  boardQuery,
  ganttQuery,
  taskListQuery,
  taskOptionsQuery,
  taskQuery,
} from '#/features/tasks/task.queries'
import { filtersOf, taskSearchSchema } from '#/features/tasks/task.schemas'

const authedRoute = getRouteApi('/_authed')
const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

// /w/$ws/p/$KEY/tasks?view=kanban&status=…&task=42 (P-06 → D-52, D-54; Sheet ?task=42, D-47);
// ?view=gantt&zoom=day|month (D-60; the zoom is not a loader dependency: the data does not depend on it).
export const Route = createFileRoute('/_authed/w/$workspace/p/$project/tasks/')({
  validateSearch: taskSearchSchema,
  loaderDeps: ({ search }) => ({
    filters: filtersOf(search),
    view: search.view ?? 'list',
    task: search.task,
  }),
  loader: async ({ context, params, deps }) => {
    const ref = { workspace: params.workspace, project: params.project }
    // The task in the Sheet loads alongside, without blocking the view.
    if (deps.task) void context.queryClient.prefetchQuery(taskQuery(ref, deps.task))
    await Promise.all([
      context.queryClient.ensureQueryData(taskOptionsQuery(ref)),
      deps.view === 'kanban'
        ? context.queryClient.ensureQueryData(boardQuery(ref, deps.filters))
        : deps.view === 'gantt'
          ? Promise.all([
              context.queryClient.ensureQueryData(ganttQuery(ref, deps.filters)),
              // The chunk too: the Gantt then renders without its Suspense fallback (tasks-page.tsx).
              preloadGanttView(),
            ])
          : context.queryClient.ensureQueryData(taskListQuery(ref, deps.filters)),
    ])
  },
  head: ({ params }) => ({ meta: [{ title: `Tasks · ${params.project} · Taskr` }] }),
  // No pendingComponent: its skeleton comes from the project layout (ProjectOutlet).
  component: TasksRoute,
})

function TasksRoute() {
  const { user } = authedRoute.useRouteContext()
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <TasksPage
      projectRef={{ workspace: params.workspace, project: params.project }}
      projectKey={project.key}
      myRole={project.myRole}
      myName={user.name}
      search={search}
      onSearchChange={(next) => navigate({ search: next })}
    />
  )
}
