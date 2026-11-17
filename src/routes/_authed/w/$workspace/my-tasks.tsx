import { createFileRoute } from '@tanstack/react-router'

import { MyTasksPage } from '#/features/tasks/components/my-tasks-page'
import { MyTasksSkeleton } from '#/features/tasks/components/task-skeletons'
import { myTasksQuery } from '#/features/tasks/task.queries'
import { myTasksSearchSchema } from '#/features/tasks/task.schemas'

// /w/$ws/my-tasks?project=KEY (D-68): the open tasks assigned to the viewer in the workspace, grouped by due date.
// The project filter is applied in the browser: the groups and the badge do not depend on it.
export const Route = createFileRoute('/_authed/w/$workspace/my-tasks')({
  validateSearch: myTasksSearchSchema,
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(myTasksQuery(params.workspace)),
  head: () => ({ meta: [{ title: 'My tasks · Taskr' }] }),
  pendingComponent: MyTasksSkeleton,
  component: MyTasksRoute,
})

function MyTasksRoute() {
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <MyTasksPage
      workspace={params.workspace}
      project={search.project}
      onProjectChange={(project) => navigate({ search: { project } })}
    />
  )
}
