// Project access resolution (D-25): session user + workspace slug + project key → project and effective role,
// in a single query. Server only (import protection: server/ folder).
import { and, eq } from 'drizzle-orm'

import { effectiveProjectRole, type ProjectRole } from '#/features/projects/project.rules'
import { db } from '#/server/db/client'
import { member, organization, project, projectMember } from '#/server/db/schema'

// Context handed to every project data access function (P-12 / D-48): they always filter by `projectId`.
export type ProjectContext = {
  userId: string
  projectId: string
  role: ProjectRole
}

export type ProjectAccess = ProjectContext & {
  workspaceId: string
  memberId: string
  // Workspace-level rights on the project itself (deletion, D-50) depend on it, not on the effective role.
  workspaceRole: string
  key: string
  name: string
}

// Returns null when the workspace or the project does not exist, or when the user has no access to it: callers
// answer 404 in every case, so the response does not reveal which projects exist (P-12 / D-48).
export async function resolveProjectAccess(input: {
  userId: string
  workspaceSlug: string
  projectKey: string
}): Promise<ProjectAccess | null> {
  const [row] = await db
    .select({
      projectId: project.id,
      workspaceId: project.workspaceId,
      key: project.key,
      name: project.name,
      memberId: member.id,
      workspaceRole: member.role,
      projectRole: projectMember.role,
    })
    .from(organization)
    .innerJoin(
      member,
      and(eq(member.organizationId, organization.id), eq(member.userId, input.userId)),
    )
    .innerJoin(
      project,
      and(eq(project.workspaceId, organization.id), eq(project.key, input.projectKey)),
    )
    .leftJoin(
      projectMember,
      and(eq(projectMember.projectId, project.id), eq(projectMember.memberId, member.id)),
    )
    .where(eq(organization.slug, input.workspaceSlug))
    .limit(1)

  if (!row) return null
  const role = effectiveProjectRole(row.workspaceRole, row.projectRole)
  if (!role) return null

  return {
    userId: input.userId,
    projectId: row.projectId,
    role,
    workspaceId: row.workspaceId,
    memberId: row.memberId,
    workspaceRole: row.workspaceRole,
    key: row.key,
    name: row.name,
  }
}
