// Search of the command palette (D-27, D-64): tasks of the projects the viewer can see in the workspace. Server only.
import { and, desc, eq, ilike, isNull, or, type SQL, sql } from 'drizzle-orm'

import { escapeLikePattern, parseSearchQuery } from '#/features/command/command.rules'
import { searchResultLimit } from '#/features/command/command.schemas'
import { visibleProjectsOf } from '#/features/projects/server/projects'
import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { db } from '#/server/db/client'
import { project, task, taskStatus } from '#/server/db/schema'

// A live task matches by its title (case-insensitive substring) or by its key: "ORB-42" (that task first), "42" or
// "#42" (task 42 of each project). Deleted tasks (D-22) are not found. The most recently updated come first.
export async function searchTasks(ws: WorkspaceContext, query: string) {
  const parsed = parseSearchQuery(query)
  const byKey =
    parsed.key !== undefined && parsed.number !== undefined
      ? and(eq(project.key, parsed.key), eq(task.number, parsed.number))
      : undefined
  const byNumber =
    parsed.key === undefined && parsed.number !== undefined
      ? eq(task.number, parsed.number)
      : undefined
  const matches = [
    ilike(task.title, `%${escapeLikePattern(parsed.text)}%`),
    byKey,
    byNumber,
  ].filter((c): c is SQL => c !== undefined)
  const exact = byKey ?? byNumber

  return db
    .select({
      number: task.number,
      title: task.title,
      type: task.type,
      projectKey: project.key,
      projectName: project.name,
      statusName: taskStatus.name,
      statusColor: taskStatus.color,
    })
    .from(task)
    .innerJoin(project, eq(project.id, task.projectId))
    .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
    .where(and(visibleProjectsOf(ws), isNull(task.deletedAt), or(...matches)))
    .orderBy(...(exact ? [desc(sql`(${exact})`)] : []), desc(task.updatedAt), desc(task.number))
    .limit(searchResultLimit)
}
