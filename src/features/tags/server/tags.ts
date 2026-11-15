// Project tags (brief, D-17). Every function is scoped to ctx.projectId (D-48). Server only.
// No uniqueness of names: P-28 (unique, case-insensitive) is not validated.
import { and, asc, eq, sql } from 'drizzle-orm'

import type { ProjectContext } from '#/features/projects/server/project-access'
import type { CreateTagInput, UpdateTagInput } from '#/features/tags/tag.schemas'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { tag, taskTag } from '#/server/db/schema'

const notFound = () => fail('This tag no longer exists. Reload the page.')

export function findTags(ctx: ProjectContext) {
  return db
    .select({
      id: tag.id,
      name: tag.name,
      color: tag.color,
      // db.$count keeps the outer column qualified (see statuses.ts).
      taskCount: db.$count(taskTag, eq(taskTag.tagId, tag.id)),
    })
    .from(tag)
    .where(eq(tag.projectId, ctx.projectId))
    .orderBy(asc(sql`lower(${tag.name})`))
}

export async function addTag(ctx: ProjectContext, input: CreateTagInput) {
  const [row] = await db
    .insert(tag)
    .values({ projectId: ctx.projectId, ...input })
    .returning({ id: tag.id })
  return { ok: true as const, id: row.id }
}

export async function editTag(ctx: ProjectContext, input: UpdateTagInput) {
  const updated = await db
    .update(tag)
    .set({ name: input.name, color: input.color })
    .where(and(eq(tag.id, input.tagId), eq(tag.projectId, ctx.projectId)))
    .returning({ id: tag.id })
  return updated.length > 0 ? { ok: true as const } : notFound()
}

// The tag disappears from its tasks (task_tag cascade).
export async function dropTag(ctx: ProjectContext, tagId: string) {
  const deleted = await db
    .delete(tag)
    .where(and(eq(tag.id, tagId), eq(tag.projectId, ctx.projectId)))
    .returning({ id: tag.id })
  return deleted.length > 0 ? { ok: true as const } : notFound()
}
