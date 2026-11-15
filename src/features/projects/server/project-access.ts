// Project access resolution (D-25): session user + workspace slug + project key → project and effective role,
// in a single query. Server only (import protection: server/ folder).
import { and, asc, eq, inArray, isNotNull, or, type SQL } from 'drizzle-orm'

import { effectiveProjectRole, type ProjectRole } from '#/features/projects/project.rules'
import { workspaceManagerRoles } from '#/features/workspaces/workspace.rules'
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

// Every project a user can see, across all their workspaces (the SQL twin of effectiveProjectRole): all projects of
// the workspaces they own or administer (BR-003), and the projects where they have a project role (BR-004).
// `where` narrows the list (a workspace, a project…) and may use the project and organization tables.
function visibleTo(userId: string) {
  return {
    member: and(eq(member.organizationId, project.workspaceId), eq(member.userId, userId)),
    projectRole: and(
      eq(projectMember.projectId, project.id),
      eq(projectMember.memberId, member.id),
    ),
    visible: or(inArray(member.role, [...workspaceManagerRoles]), isNotNull(projectMember.role)),
  }
}

// Ids only, as a subquery: the user grid counts only what the viewer can see (D-12).
export function viewerProjectIds(userId: string, where?: SQL) {
  const on = visibleTo(userId)
  return db
    .select({ id: project.id })
    .from(project)
    .innerJoin(organization, eq(organization.id, project.workspaceId))
    .innerJoin(member, on.member)
    .leftJoin(projectMember, on.projectRole)
    .where(and(on.visible, where))
}

// With names, by workspace then project name (filters of the profile grid, BR-163).
export function viewerProjectList(userId: string, where?: SQL) {
  const on = visibleTo(userId)
  return db
    .select({
      key: project.key,
      name: project.name,
      workspaceSlug: organization.slug,
      workspaceName: organization.name,
    })
    .from(project)
    .innerJoin(organization, eq(organization.id, project.workspaceId))
    .innerJoin(member, on.member)
    .leftJoin(projectMember, on.projectRole)
    .where(and(on.visible, where))
    .orderBy(asc(organization.name), asc(project.name))
}
