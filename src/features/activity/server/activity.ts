// Contribution grids from the task_event journal (D-16, BR-161). Days are calendar days in the viewer's time zone
// (D-23). Each function returns a query (not its result) so that callers can put it in a db.batch. Server only.
//
// The time zone is a query parameter. Postgres does not see two parameters as the same expression, so the day
// expression is grouped and sorted by position (`group by 1`), not repeated.
import { and, eq, gte, inArray, isNotNull, type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

import {
  type Activity,
  type ActivityWindow,
  activityOf,
  activityWindow,
  trendStart,
} from '#/features/activity/activity.rules'
import { type ProjectContext, viewerProjectIds } from '#/features/projects/server/project-access'
import { type Day, todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { taskEvent } from '#/server/db/schema'

// Calendar day (YYYY-MM-DD) of a timestamp in a time zone.
export const dayIn = (column: AnyPgColumn, timeZone: string) =>
  sql<string>`to_char((${column} at time zone ${timeZone})::date, 'YYYY-MM-DD')`

// First instant of a calendar day in a time zone.
export const startOfDayIn = (day: Day, timeZone: string) =>
  sql`((${day})::date::timestamp at time zone ${timeZone})`

const distinctTasks = sql<number>`count(distinct ${taskEvent.taskId})::int`.mapWith(Number)

// Project grid (BR-160, D-16): distinct tasks touched per day. O-12 → D-58: every event written by a person
// counts; system events (actor null: unassignment when a member loses access, D-42) do not.
export function projectActivityQuery(projectId: string, timeZone: string, window: ActivityWindow) {
  return db
    .select({ day: dayIn(taskEvent.createdAt, timeZone), count: distinctTasks })
    .from(taskEvent)
    .where(
      and(
        eq(taskEvent.projectId, projectId),
        isNotNull(taskEvent.actorId),
        gte(taskEvent.createdAt, startOfDayIn(window.start, timeZone)),
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`)
}

// User grid (BR-162, D-08): tasks the target user was credited with (assignee when the task went to done), per day.
// O-13 → D-58: every completion counts on its own day, at most once per task and day. D-12: only in the projects
// the viewer can see (`scope` narrows them further: a workspace, a project).
export function userActivityQuery(input: {
  viewerId: string
  targetId: string
  timeZone: string
  window: ActivityWindow
  scope?: SQL
}) {
  return db
    .select({ day: dayIn(taskEvent.createdAt, input.timeZone), count: distinctTasks })
    .from(taskEvent)
    .where(
      and(
        eq(taskEvent.type, 'completed'),
        eq(taskEvent.creditedUserId, input.targetId),
        gte(taskEvent.createdAt, startOfDayIn(input.window.start, input.timeZone)),
        inArray(taskEvent.projectId, viewerProjectIds(input.viewerId, input.scope)),
      ),
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`)
}

// Activity trend of the project cards (2026-11-17): the measure of the project grid (D-58), per project and rolling
// week ending `today` (weeksAgo 0 = the last 7 days). `projectIds` is a subquery of the projects the viewer can see.
export function projectsTrendQuery(projectIds: SQLWrapper, timeZone: string, today: Day) {
  // date - date is a number of days; integer division by 7 gives the rolling week.
  const weeksAgo = sql<number>`((${today})::date - (${taskEvent.createdAt} at time zone ${timeZone})::date) / 7`
  return db
    .select({
      projectId: taskEvent.projectId,
      weeksAgo: weeksAgo.mapWith(Number),
      count: distinctTasks,
    })
    .from(taskEvent)
    .where(
      and(
        inArray(taskEvent.projectId, projectIds),
        isNotNull(taskEvent.actorId),
        gte(taskEvent.createdAt, startOfDayIn(trendStart(today), timeZone)),
      ),
    )
    .groupBy(sql`1`, sql`2`)
}

export async function findProjectActivity(
  ctx: ProjectContext,
  timeZone: string,
): Promise<Activity> {
  const window = activityWindow(todayIn(timeZone))
  return activityOf(window, await projectActivityQuery(ctx.projectId, timeZone, window))
}
