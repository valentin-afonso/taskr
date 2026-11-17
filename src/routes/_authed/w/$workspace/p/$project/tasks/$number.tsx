import { createFileRoute, getRouteApi, Link, notFound } from '@tanstack/react-router'
import { TaskPage } from '#/features/tasks/components/task-page'
import { TaskPageSkeleton } from '#/features/tasks/components/task-skeletons'
import { taskOptionsQuery, taskQuery } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import { taskNumberSchema } from '#/features/tasks/task.schemas'

const authedRoute = getRouteApi('/_authed')
const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

// Canonical page of a task: /w/$ws/p/$KEY/tasks/42 (D-20, D-47). Missing or deleted task: 404.
export const Route = createFileRoute('/_authed/w/$workspace/p/$project/tasks/$number')({
  loader: async ({ context, params }) => {
    const number = taskNumberSchema.safeParse(params.number)
    if (!number.success) throw notFound()
    const ref = { workspace: params.workspace, project: params.project }
    const [, task] = await Promise.all([
      context.queryClient.ensureQueryData(taskOptionsQuery(ref)),
      context.queryClient.ensureQueryData(taskQuery(ref, number.data)),
    ])
    return { number: number.data, title: task.title }
  },
  head: ({ loaderData, params }) => ({
    meta: [
      {
        title: loaderData
          ? `${formatTaskKey(params.project, loaderData.number)} ${loaderData.title} · Taskr`
          : 'Taskr',
      },
    ],
  }),
  pendingComponent: TaskPageSkeleton,
  component: TaskRoute,
  notFoundComponent: TaskNotFound,
})

function TaskRoute() {
  const { user } = authedRoute.useRouteContext()
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const { number } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  const projectRef = { workspace: params.workspace, project: params.project }
  return (
    <TaskPage
      projectRef={projectRef}
      projectKey={project.key}
      myRole={project.myRole}
      myName={user.name}
      number={number}
      onDeleted={() => navigate({ to: '/w/$workspace/p/$project/tasks', params: projectRef })}
    />
  )
}

function TaskNotFound() {
  const params = Route.useParams()
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <h2 className="text-xl font-semibold">Task not found</h2>
      <p className="text-sm text-muted-foreground">It does not exist, or it was deleted.</p>
      <Link
        to="/w/$workspace/p/$project/tasks"
        params={{ workspace: params.workspace, project: params.project }}
        className="text-sm underline"
      >
        Back to tasks
      </Link>
    </div>
  )
}
