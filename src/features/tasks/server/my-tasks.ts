// My tasks (D-68): the open tasks assigned to the viewer in the projects of a workspace they can see. Server only.
import { and, asc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm'

import { visibleProjectsOf } from '#/features/projects/server/projects'
import { isTaskLocked } from '#/features/tasks/task.rules'
import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { project, subtask, task, taskStatus, version } from '#/server/db/schema'

// The page shows at most this many tasks (the soonest due first) and says when there are more.
export const myTaskLimit = 500

// Open: live, assigned to the viewer, not in a done column, in a project of the workspace they can see (BR-003,
// BR-004). Losing access already unassigns (D-42); the project filter keeps the query safe on its own.
function openTasksOf(ws: WorkspaceContext) {
  return and(
    eq(task.assigneeId, ws.userId),
    isNull(task.deletedAt),
    ne(taskStatus.category, 'done'),
    inArray(
      task.projectId,
      db.select({ id: project.id }).from(project).where(visibleProjectsOf(ws)),
    ),
  )
}

export async function findMyTasks(ws: WorkspaceContext, timeZone: string) {
  const rows = await db
    .select({
      id: task.id,
      number: task.number,
      title: task.title,
      type: task.type,
      statusId: task.statusId,
      category: taskStatus.category,
      startDate: task.startDate,
      dueDate: task.dueDate,
      versionStatus: version.status,
      projectId: task.projectId,
      projectKey: project.key,
      projectName: project.name,
      subtaskCount: db.$count(subtask, eq(subtask.taskId, task.id)),
      subtaskDone: db.$count(subtask, and(eq(subtask.taskId, task.id), eq(subtask.done, true))),
    })
    .from(task)
    .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
    .innerJoin(project, eq(project.id, task.projectId))
    .leftJoin(version, eq(version.id, task.versionId))
    .where(openTasksOf(ws))
    .orderBy(sql`${task.dueDate} asc nulls last`, asc(project.key), asc(task.number))
    .limit(myTaskLimit + 1)

  const tasks = rows.slice(0, myTaskLimit).map(({ versionStatus, ...t }) => ({
    ...t,
    // A released version locks its tasks (D-45); its open tasks moved at release (BR-045), so this stays false
    // unless the data was changed by hand.
    locked: isTaskLocked(versionStatus),
  }))

  // The columns of the projects in the list, in board order: the status select of each task offers its own.
  const projectIds = [...new Set(tasks.map((t) => t.projectId))]
  const statuses =
    projectIds.length === 0
      ? []
      : await db
          .select({
            id: taskStatus.id,
            projectId: taskStatus.projectId,
            name: taskStatus.name,
            color: taskStatus.color,
            category: taskStatus.category,
          })
          .from(taskStatus)
          .where(inArray(taskStatus.projectId, projectIds))
          .orderBy(asc(taskStatus.projectId), asc(taskStatus.position))

  return {
    today: todayIn(timeZone),
    tasks,
    hasMore: rows.length > myTaskLimit,
    statuses,
  }
}

// Sidebar badge (D-68): open tasks due today or before, in the viewer's calendar (D-23).
export async function countMyDueTasks(ws: WorkspaceContext, timeZone: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int`.mapWith(Number) })
    .from(task)
    .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
    .where(and(openTasksOf(ws), lte(task.dueDate, todayIn(timeZone))))
  return row?.count ?? 0
}
