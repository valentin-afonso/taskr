// Project members (D-09, D-41, D-42). Server only.
import { and, asc, eq } from 'drizzle-orm'

import { effectiveProjectRole } from '#/features/projects/project.rules'
import type { SetProjectMemberInput } from '#/features/projects/project.schemas'
import type { ProjectAccess } from '#/features/projects/server/project-access'
import { canManageWorkspace } from '#/features/workspaces/workspace.rules'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { member, projectMember, user } from '#/server/db/schema'

// Every workspace member with their access to the project: workspace owners / admins are admins of every project
// (`inherited`), the others have their project role or no access (role null, candidates to add).
export async function findProjectMembers(access: ProjectAccess) {
  const rows = await db
    .select({
      memberId: member.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      workspaceRole: member.role,
      projectRole: projectMember.role,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .leftJoin(
      projectMember,
      and(eq(projectMember.memberId, member.id), eq(projectMember.projectId, access.projectId)),
    )
    .where(eq(member.organizationId, access.workspaceId))
    .orderBy(asc(user.name))

  return rows.map((r) => ({
    memberId: r.memberId,
    userId: r.userId,
    name: r.name,
    email: r.email,
    workspaceRole: r.workspaceRole,
    role: effectiveProjectRole(r.workspaceRole, r.projectRole),
    inherited: canManageWorkspace(r.workspaceRole),
  }))
}

// Adds a workspace member to the project or changes their project role (upsert).
export async function saveProjectMember(access: ProjectAccess, input: SetProjectMemberInput) {
  // D-41: only a member of this workspace. The membership row cannot move to another workspace, so checking it
  // first is enough; if it is deleted meanwhile, the foreign key refuses the insert.
  const [target] = await db
    .select({ role: member.role })
    .from(member)
    .where(and(eq(member.id, input.memberId), eq(member.organizationId, access.workspaceId)))
  if (!target) return fail('This person is not a member of the workspace anymore. Reload the page.')
  if (canManageWorkspace(target.role)) {
    return fail('Workspace owners and admins already manage every project.')
  }

  await db
    .insert(projectMember)
    .values({ projectId: access.projectId, memberId: input.memberId, role: input.role })
    .onConflictDoUpdate({
      target: [projectMember.projectId, projectMember.memberId],
      set: { role: input.role },
    })
  return { ok: true as const }
}

// Their tasks in the project are unassigned by the D-42 trigger, in the same statement.
export async function dropProjectMember(access: ProjectAccess, memberId: string) {
  await db
    .delete(projectMember)
    .where(and(eq(projectMember.projectId, access.projectId), eq(projectMember.memberId, memberId)))
  return { ok: true as const }
}
