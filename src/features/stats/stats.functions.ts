import { createServerFn } from '@tanstack/react-start'

import { timeZoneOrUtc } from '#/features/activity/activity.rules'
import { projectMiddleware } from '#/features/projects/project.middleware'
import { findProjectStats } from '#/features/stats/server/stats'

// Statistics of the project overview (F-23, D-28), for every project member, in the viewer's time zone (D-23).
export const getProjectStats = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) =>
    findProjectStats(context.project, timeZoneOrUtc(context.session.user.timezone)),
  )

export type ProjectStats = Awaited<ReturnType<typeof getProjectStats>>
