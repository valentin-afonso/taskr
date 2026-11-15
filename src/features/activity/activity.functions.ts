import { createServerFn } from '@tanstack/react-start'

import { timeZoneOrUtc } from '#/features/activity/activity.rules'
import { findProjectActivity } from '#/features/activity/server/activity'
import { projectMiddleware } from '#/features/projects/project.middleware'

// Contribution grid of the project (F-21), for every project member, in the viewer's time zone (D-23).
export const getProjectActivity = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) =>
    findProjectActivity(context.project, timeZoneOrUtc(context.session.user.timezone)),
  )
