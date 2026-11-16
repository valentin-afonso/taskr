import { createServerFn } from '@tanstack/react-start'

import { searchTasksSchema } from '#/features/command/command.schemas'
import { searchTasks as findMatchingTasks } from '#/features/command/server/search'
import { workspaceMiddleware } from '#/features/workspaces/workspace.middleware'

// Tasks of the command palette (D-64): visible projects of the workspace only (BR-003, BR-004).
export const searchTasks = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .validator(searchTasksSchema)
  .handler(({ context, data }) => findMatchingTasks(context.workspace, data.q))

export type TaskSearchResult = Awaited<ReturnType<typeof searchTasks>>[number]
