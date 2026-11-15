// Gantt view (F-17, P-05 → D-60): dated tasks, unscheduled tasks and version milestones, in one round trip
// (db.batch). Scoped to ctx.projectId (D-48). Server only.
import { and, asc, desc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm'

import { dayIn } from '#/features/activity/server/activity'
import type { ProjectContext } from '#/features/projects/server/project-access'
import {
  ganttMilestones,
  ganttTaskLimit,
  ganttUnscheduledLimit,
} from '#/features/tasks/gantt.rules'
import type { TaskFilters } from '#/features/tasks/task.schemas'
import { todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { task, version } from '#/server/db/schema'

import { filterConditions, listColumns } from './tasks'

// The filters apply to the tasks (BR-143), not to the milestones: every version with a date is shown. "Today" and
// the release days are in the viewer's time zone (D-23).
export async function findGantt(ctx: ProjectContext, filters: TaskFilters, timeZone: string) {
  const matching = filterConditions(ctx, filters)
  const [dated, unscheduled, versions] = await db.batch([
    // Soonest first: by start, or by due date for a task that only has one.
    db
      .select(listColumns)
      .from(task)
      .where(and(matching, or(isNotNull(task.startDate), isNotNull(task.dueDate))))
      .orderBy(sql`coalesce(${task.startDate}, ${task.dueDate})`, asc(task.number))
      .limit(ganttTaskLimit + 1),
    db
      .select({ ...listColumns, total: sql<number>`(count(*) over ())::int` })
      .from(task)
      .where(and(matching, isNull(task.startDate), isNull(task.dueDate)))
      .orderBy(desc(task.number))
      .limit(ganttUnscheduledLimit),
    db
      .select({
        id: version.id,
        name: version.name,
        status: version.status,
        targetDate: version.targetDate,
        // NULL for a planned version.
        releasedDay: sql<string | null>`${dayIn(version.releasedAt, timeZone)}`,
      })
      .from(version)
      .where(eq(version.projectId, ctx.projectId)),
  ])

  return {
    today: todayIn(timeZone),
    tasks: dated.slice(0, ganttTaskLimit),
    hasMore: dated.length > ganttTaskLimit,
    unscheduled: {
      tasks: unscheduled.map(({ total: _total, ...row }) => row),
      total: unscheduled[0]?.total ?? 0,
    },
    milestones: ganttMilestones(versions),
  }
}
