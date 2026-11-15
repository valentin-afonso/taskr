import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'

// Project header data and the viewer's effective role (the UI derives what to show with can()).
// First consumer of projectMiddleware; the project pages arrive in phase 3.
export const getProject = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(async ({ context }) => {
    const { projectId, key, name, role } = context.project
    return { id: projectId, key, name, myRole: role }
  })

export type ProjectSummary = Awaited<ReturnType<typeof getProject>>
