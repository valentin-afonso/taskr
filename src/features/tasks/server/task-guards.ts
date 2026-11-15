// SQL conditions shared by the task writes. They go into the WHERE clause of the write itself, so a task deleted or
// locked (its version released) between the read and the write is not changed. Server only.
import { and, eq, exists, inArray, isNotNull, isNull, ne, or, type SQL, sql } from 'drizzle-orm'

import { db } from '#/server/db/client'
import { member, project, projectMember, task, version } from '#/server/db/schema'

// The task exists in the project and is not soft-deleted (comments are still allowed on a locked task, D-45).
export function liveTask(projectId: string, taskId: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(task)
      .where(and(eq(task.id, taskId), eq(task.projectId, projectId), isNull(task.deletedAt))),
  )
}

// Live, and not in a released version (D-45): its fields, sub-tasks and place can change.
export function editableTask(projectId: string, taskId: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(task)
      .leftJoin(version, eq(version.id, task.versionId))
      .where(
        and(
          eq(task.id, taskId),
          eq(task.projectId, projectId),
          isNull(task.deletedAt),
          or(isNull(version.status), ne(version.status, 'released')),
        ),
      ),
  )
}

// Whether a user can be assigned a task of the project: workspace owner / admin, or a project role (D-09, D-42).
// The same rule as effectiveProjectRole, written in SQL.
export async function canBeAssigned(projectId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql`1` })
    .from(project)
    .innerJoin(
      member,
      and(eq(member.organizationId, project.workspaceId), eq(member.userId, userId)),
    )
    .leftJoin(
      projectMember,
      and(eq(projectMember.projectId, project.id), eq(projectMember.memberId, member.id)),
    )
    .where(
      and(
        eq(project.id, projectId),
        or(inArray(member.role, ['owner', 'admin']), isNotNull(projectMember.role)),
      ),
    )
    .limit(1)
  return row !== undefined
}
