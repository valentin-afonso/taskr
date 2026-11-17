import { createServerFn } from '@tanstack/react-start'

import { countMyDueTasks, findMyTasks } from '#/features/tasks/server/my-tasks'
import { workspaceMiddleware } from '#/features/workspaces/workspace.middleware'
import { timeZoneOrUtc } from '#/lib/days'

// My tasks (D-68), in the viewer's time zone (D-23). The status is changed with updateTask, like in the list view.
export const listMyTasks = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .handler(({ context }) =>
    findMyTasks(context.workspace, timeZoneOrUtc(context.session.user.timezone)),
  )

export type MyTasks = Awaited<ReturnType<typeof listMyTasks>>
export type MyTaskRow = MyTasks['tasks'][number]

// Sidebar badge (D-68): open tasks due today or overdue.
export const getMyDueCount = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .handler(({ context }) =>
    countMyDueTasks(context.workspace, timeZoneOrUtc(context.session.user.timezone)),
  )
