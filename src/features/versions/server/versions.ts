// Project versions (D-14, D-44, D-46). Every function is scoped to ctx.projectId (D-48). Server only.
// Release and unrelease come with the changelog (phase 6).
import { and, desc, eq, isNull } from 'drizzle-orm'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { formatSemver, type Semver } from '#/features/versions/version.rules'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { isUniqueViolation } from '#/server/db/errors'
import { task, version } from '#/server/db/schema'

const taken = (v: Semver) => fail(`Version ${formatSemver(v)} already exists in this project.`)

export function findVersions(ctx: ProjectContext) {
  return db
    .select({
      id: version.id,
      name: version.name,
      major: version.major,
      minor: version.minor,
      patch: version.patch,
      status: version.status,
      releasedAt: version.releasedAt,
      // db.$count keeps the outer column qualified (see statuses.ts).
      taskCount: db.$count(task, and(eq(task.versionId, version.id), isNull(task.deletedAt))),
    })
    .from(version)
    .where(eq(version.projectId, ctx.projectId))
    .orderBy(desc(version.major), desc(version.minor), desc(version.patch))
}

export async function addVersion(ctx: ProjectContext, v: Semver) {
  try {
    const [row] = await db
      .insert(version)
      .values({ projectId: ctx.projectId, ...v })
      .returning({ id: version.id })
    return { ok: true as const, id: row.id }
  } catch (error) {
    if (isUniqueViolation(error)) return taken(v)
    throw error
  }
}

// Only a planned version can be renumbered: a released one is locked (D-14).
export async function editVersion(ctx: ProjectContext, versionId: string, v: Semver) {
  try {
    const updated = await db
      .update(version)
      .set(v)
      .where(
        and(
          eq(version.id, versionId),
          eq(version.projectId, ctx.projectId),
          eq(version.status, 'planned'),
        ),
      )
      .returning({ id: version.id })
    return updated.length > 0
      ? { ok: true as const }
      : fail('Only planned versions can be renamed. Reload the page.')
  } catch (error) {
    if (isUniqueViolation(error)) return taken(v)
    throw error
  }
}

// D-44: only a planned version can be deleted; its tasks go back to the backlog (version_id SET NULL in the schema).
export async function dropVersion(ctx: ProjectContext, versionId: string) {
  const deleted = await db
    .delete(version)
    .where(
      and(
        eq(version.id, versionId),
        eq(version.projectId, ctx.projectId),
        eq(version.status, 'planned'),
      ),
    )
    .returning({ id: version.id })
  return deleted.length > 0
    ? { ok: true as const }
    : fail('Only planned versions can be deleted. Reload the page.')
}
