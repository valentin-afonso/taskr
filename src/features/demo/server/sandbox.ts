// Sandboxes of demo visitors (D-03, D-62). The copy itself is SQL: clone_demo_workspace() in
// drizzle/0007_demo_functions.sql (one round trip, cap of D-30 applied first).
import { asc, eq, sql } from 'drizzle-orm'

import { MAX_SANDBOXES } from '#/features/demo/demo.rules'
import { db } from '#/server/db/client'
import { demoSandbox, organization, project } from '#/server/db/schema'

export type SandboxLocation = { workspace: string; project: string | null }

export async function cloneSandbox(userId: string): Promise<SandboxLocation> {
  const { rows } = await db.execute<{ workspace_slug: string; project_key: string | null }>(
    sql`select * from clone_demo_workspace(${userId}, ${MAX_SANDBOXES})`,
  )
  const [row] = rows
  if (!row) throw new Error('clone_demo_workspace returned no row')
  return { workspace: row.workspace_slug, project: row.project_key }
}

// Where a returning visitor lands: their sandbox and its first project.
export async function findSandbox(userId: string): Promise<SandboxLocation | null> {
  const [row] = await db
    .select({ workspace: organization.slug, project: project.key })
    .from(demoSandbox)
    .innerJoin(organization, eq(organization.id, demoSandbox.workspaceId))
    .leftJoin(project, eq(project.workspaceId, demoSandbox.workspaceId))
    .where(eq(demoSandbox.userId, userId))
    .orderBy(asc(project.createdAt))
    .limit(1)
  return row ?? null
}
