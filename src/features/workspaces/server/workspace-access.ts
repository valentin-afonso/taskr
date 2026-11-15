// Workspace access resolution: session user + workspace slug → membership, in one query. Server only.
import { and, eq } from 'drizzle-orm'

import { db } from '#/server/db/client'
import { member, organization } from '#/server/db/schema'

export type WorkspaceContext = {
  userId: string
  workspaceId: string
  memberId: string
  role: string
}

// Null when the workspace does not exist or the user is not a member: callers answer 404 in both cases.
export async function resolveWorkspaceAccess(input: {
  userId: string
  workspaceSlug: string
}): Promise<WorkspaceContext | null> {
  const [row] = await db
    .select({ workspaceId: organization.id, memberId: member.id, role: member.role })
    .from(organization)
    .innerJoin(
      member,
      and(eq(member.organizationId, organization.id), eq(member.userId, input.userId)),
    )
    .where(eq(organization.slug, input.workspaceSlug))
    .limit(1)
  return row ? { userId: input.userId, ...row } : null
}
