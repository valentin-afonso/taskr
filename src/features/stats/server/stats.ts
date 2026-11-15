// Project statistics (D-28, BR-182, BR-183): one aggregate query per block, all in one read-only batch (one round
// trip). Scoped to ctx.projectId (D-48). Server only.
import { and, asc, eq, gte, isNull, lt, ne, sql } from 'drizzle-orm'

import { todayIn } from '#/features/activity/activity.rules'
import { startOfDayIn } from '#/features/activity/server/activity'
import type { ProjectContext } from '#/features/projects/server/project-access'
import { fillVelocity, velocityStart } from '#/features/stats/stats.rules'
import { db } from '#/server/db/client'
import { task, taskEvent, taskStatus, user } from '#/server/db/schema'

// The overview lists this many overdue tasks (the soonest due first), with the total.
export const overdueListLimit = 5

const count = sql<number>`count(*)::int`.mapWith(Number)

export async function findProjectStats(ctx: ProjectContext, timeZone: string) {
  const today = todayIn(timeZone)
  const liveTask = and(eq(task.projectId, ctx.projectId), isNull(task.deletedAt))
  const week = sql<string>`to_char(date_trunc('week', ${taskEvent.createdAt} at time zone ${timeZone})::date, 'YYYY-MM-DD')`

  const [byStatus, byType, overdue, velocity] = await db.batch([
    // Live tasks per column, empty columns included, in board order.
    db
      .select({
        id: taskStatus.id,
        name: taskStatus.name,
        color: taskStatus.color,
        category: taskStatus.category,
        count: sql<number>`count(${task.id})::int`.mapWith(Number),
      })
      .from(taskStatus)
      .leftJoin(task, and(eq(task.statusId, taskStatus.id), isNull(task.deletedAt)))
      .where(eq(taskStatus.projectId, ctx.projectId))
      .groupBy(taskStatus.id)
      .orderBy(asc(taskStatus.position)),
    // Live tasks per type.
    db.select({ type: task.type, count }).from(task).where(liveTask).groupBy(task.type),
    // Overdue (BR-182): due before today in the viewer's calendar (D-23), not in a done column.
    db
      .select({
        number: task.number,
        title: task.title,
        dueDate: task.dueDate,
        assigneeName: user.name,
        total: sql<number>`count(*) over ()::int`.mapWith(Number),
      })
      .from(task)
      .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
      .leftJoin(user, eq(user.id, task.assigneeId))
      .where(and(liveTask, ne(taskStatus.category, 'done'), lt(task.dueDate, today)))
      .orderBy(asc(task.dueDate), asc(task.number))
      .limit(overdueListLimit),
    // Velocity (BR-182): distinct tasks completed per week (Monday first), last 12 weeks. Like the grids, a deleted
    // task keeps counting (BR-072).
    db
      .select({
        week,
        count: sql<number>`count(distinct ${taskEvent.taskId})::int`.mapWith(Number),
      })
      .from(taskEvent)
      .where(
        and(
          eq(taskEvent.projectId, ctx.projectId),
          eq(taskEvent.type, 'completed'),
          gte(taskEvent.createdAt, startOfDayIn(velocityStart(today), timeZone)),
        ),
      )
      .groupBy(sql`1`),
  ])

  return {
    today,
    byStatus,
    byType,
    overdue: {
      total: overdue[0]?.total ?? 0,
      tasks: overdue.map(({ total: _, ...t }) => t),
    },
    velocity: fillVelocity(today, velocity),
  }
}
