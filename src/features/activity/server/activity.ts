// Contribution grids from the task_event journal (D-16, BR-161). Days are calendar days in the viewer's time zone
// (D-23). Each function returns a query (not its result) so that callers can put it in a db.batch. Server only.
//
// The time zone is a query parameter. Postgres does not see two parameters as the same expression, so the day
// expression is grouped and sorted by position (`group by 1`), not repeated.
import {
  and,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

import {
  type Activity,
  type ActivityWindow,
  activityOf,
  activityWindow,
  contributorStart,
  rankContributors,
  type TopContributors,
  trendStart,
} from '#/features/activity/activity.rules'
import {
  type ProjectAccess,
  type ProjectContext,
  viewerProjectIds,
} from '#/features/projects/server/project-access'
import { workspaceManagerRoles } from '#/features/workspaces/workspace.rules'
import { type Day, todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { member, projectMember, task, taskEvent, user } from '#/server/db/schema'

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

// Completed tasks of the user grid by type (D-71): same credit, window and scope as userActivityQuery, counted the
// same way (at most once per task and day), so the totals match. The type is the task's current one; a purged task
// (D-22, its events kept by D-62) has no row left and is not counted.
export function userTypesQuery(input: {
  viewerId: string
  targetId: string
  timeZone: string
  window: ActivityWindow
  scope?: SQL
}) {
  const taskDays = sql<number>`count(distinct (${taskEvent.taskId}, ${dayIn(taskEvent.createdAt, input.timeZone)}))::int`
  return db
    .select({ type: task.type, count: taskDays.mapWith(Number) })
    .from(taskEvent)
    .innerJoin(task, eq(task.id, taskEvent.taskId))
    .where(
      and(
        eq(taskEvent.type, 'completed'),
        eq(taskEvent.creditedUserId, input.targetId),
        gte(taskEvent.createdAt, startOfDayIn(input.window.start, input.timeZone)),
        inArray(taskEvent.projectId, viewerProjectIds(input.viewerId, input.scope)),
      ),
    )
    .groupBy(task.type)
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

// Top contributors of the project overview (D-69), in one round trip: the people who can see the project now (the
// SQL twin of effectiveProjectRole: workspace owners / admins, BR-003, and project members), their completions per
// day and the distinct tasks they touched over the window. Ranked by rankContributors.
export async function findTopContributors(
  access: ProjectAccess,
  timeZone: string,
): Promise<TopContributors> {
  const today = todayIn(timeZone)
  const since = startOfDayIn(contributorStart(today), timeZone)
  const [people, completions, touched] = await db.batch([
    db
      .select({ userId: user.id, name: user.name })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(
        and(
          eq(member.organizationId, access.workspaceId),
          or(
            inArray(member.role, [...workspaceManagerRoles]),
            exists(
              db
                .select({ one: sql`1` })
                .from(projectMember)
                .where(
                  and(
                    eq(projectMember.projectId, access.projectId),
                    eq(projectMember.memberId, member.id),
                  ),
                ),
            ),
          ),
        ),
      ),
    // Same credit and count as the user grid (D-08, BR-168): at most once per task and day.
    db
      .select({
        userId: taskEvent.creditedUserId,
        day: dayIn(taskEvent.createdAt, timeZone),
        count: distinctTasks,
      })
      .from(taskEvent)
      .where(
        and(
          eq(taskEvent.projectId, access.projectId),
          eq(taskEvent.type, 'completed'),
          isNotNull(taskEvent.creditedUserId),
          gte(taskEvent.createdAt, since),
        ),
      )
      .groupBy(sql`1`, sql`2`),
    // Every event written by the person (D-58: system events, without an actor, are not anyone's activity).
    db
      .select({ userId: taskEvent.actorId, count: distinctTasks })
      .from(taskEvent)
      .where(
        and(
          eq(taskEvent.projectId, access.projectId),
          isNotNull(taskEvent.actorId),
          gte(taskEvent.createdAt, since),
        ),
      )
      .groupBy(sql`1`),
  ])
  return rankContributors({
    people,
    completions: completions.flatMap((c) => (c.userId ? [{ ...c, userId: c.userId }] : [])),
    touched: touched.flatMap((t) => (t.userId ? [{ ...t, userId: t.userId }] : [])),
    today,
    viewerId: access.userId,
  })
}
