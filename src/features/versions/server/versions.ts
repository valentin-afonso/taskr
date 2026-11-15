// Project versions (D-14, D-44, D-46): list, create, renumber, delete, notes, release and unrelease (D-21).
// Every function is scoped to ctx.projectId (D-48). Server only.
import { and, asc, desc, eq, exists, inArray, isNull, ne, type SQL, sql } from 'drizzle-orm'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { formatSemver, type Semver } from '#/features/versions/version.rules'
import type { ReleaseVersionInput } from '#/features/versions/version.schemas'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { isUniqueViolation } from '#/server/db/errors'
import { task, taskEvent, taskStatus, version } from '#/server/db/schema'

const taken = (v: Semver) => fail(`Version ${formatSemver(v)} already exists in this project.`)
const changed = () => fail('This version changed in the meantime. Reload the page.')

// Ids of the project's done columns (D-05: "done" is a column category, whatever its name).
function doneStatusIds(projectId: string) {
  return db
    .select({ id: taskStatus.id })
    .from(taskStatus)
    .where(and(eq(taskStatus.projectId, projectId), eq(taskStatus.category, 'done')))
}

export function findVersions(ctx: ProjectContext) {
  const ofVersion = and(eq(task.versionId, version.id), isNull(task.deletedAt))
  return db
    .select({
      id: version.id,
      name: version.name,
      major: version.major,
      minor: version.minor,
      patch: version.patch,
      status: version.status,
      releasedAt: version.releasedAt,
      notes: version.notes,
      targetDate: version.targetDate,
      // db.$count keeps the outer column qualified (see statuses.ts).
      taskCount: db.$count(task, ofVersion),
      doneCount: db.$count(
        task,
        and(ofVersion, inArray(task.statusId, doneStatusIds(ctx.projectId))),
      ),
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

// The version exists in the project and is still planned: only then can it change (D-14).
function plannedVersion(ctx: ProjectContext, versionId: string): SQL {
  return and(
    eq(version.id, versionId),
    eq(version.projectId, ctx.projectId),
    eq(version.status, 'planned'),
  ) as SQL
}

// Only a planned version can be renumbered: a released one is locked (D-14).
export async function editVersion(ctx: ProjectContext, versionId: string, v: Semver) {
  try {
    const updated = await db
      .update(version)
      .set(v)
      .where(plannedVersion(ctx, versionId))
      .returning({ id: version.id })
    return updated.length > 0
      ? { ok: true as const }
      : fail('Only planned versions can be renamed. Reload the page.')
  } catch (error) {
    if (isUniqueViolation(error)) return taken(v)
    throw error
  }
}

// Release notes (D-56) change while the version is planned; once released they are locked with it.
export async function editVersionNotes(ctx: ProjectContext, versionId: string, notes: string) {
  const updated = await db
    .update(version)
    .set({ notes })
    .where(plannedVersion(ctx, versionId))
    .returning({ id: version.id })
  return updated.length > 0
    ? { ok: true as const }
    : fail('Only the notes of a planned version can change. Reload the page.')
}

// Target date (P-27 → D-60): a planned version's milestone in the Gantt. Locked once released, like the notes.
export async function editVersionTargetDate(
  ctx: ProjectContext,
  versionId: string,
  targetDate: string | null,
) {
  const updated = await db
    .update(version)
    .set({ targetDate })
    .where(plannedVersion(ctx, versionId))
    .returning({ id: version.id })
  return updated.length > 0
    ? { ok: true as const }
    : fail('Only the target date of a planned version can change. Reload the page.')
}

// D-44: only a planned version can be deleted; its tasks go back to the backlog (version_id SET NULL in the schema).
export async function dropVersion(ctx: ProjectContext, versionId: string) {
  const deleted = await db
    .delete(version)
    .where(plannedVersion(ctx, versionId))
    .returning({ id: version.id })
  return deleted.length > 0
    ? { ok: true as const }
    : fail('Only planned versions can be deleted. Reload the page.')
}

// At most this many unfinished tasks are listed in the release dialog; the total is always given.
export const releasePreviewLimit = 200

// Release dialog (D-21, BR-045): the unfinished tasks of a planned version, i.e. live and outside a done column.
export async function findReleasePreview(ctx: ProjectContext, versionId: string) {
  const [current] = await db
    .select({ status: version.status })
    .from(version)
    .where(and(eq(version.id, versionId), eq(version.projectId, ctx.projectId)))
  if (current?.status !== 'planned') return changed()

  const rows = await db
    .select({
      id: task.id,
      number: task.number,
      title: task.title,
      type: task.type,
      statusName: taskStatus.name,
      statusColor: taskStatus.color,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(task)
    .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
    .where(
      and(
        eq(task.projectId, ctx.projectId),
        eq(task.versionId, versionId),
        isNull(task.deletedAt),
        ne(taskStatus.category, 'done'),
      ),
    )
    .orderBy(asc(task.number))
    .limit(releasePreviewLimit)

  return {
    ok: true as const,
    total: rows[0]?.total ?? 0,
    tasks: rows.map(({ total: _total, ...row }) => row),
  }
}

// Release (D-14, D-21, BR-045): in one atomic batch, the version becomes released (with its notes) and its unfinished
// tasks move to `moveTo` (another planned version) or to the backlog, with one `version_changed` event each.
// The first statement is guarded (version still planned, target still planned). It takes the row lock of the
// version, so a concurrent release waits, then finds the version released and changes nothing. The second statement
// only acts when the first one went through: `released_at` holds this release's timestamp.
export async function releaseVersion(ctx: ProjectContext, input: ReleaseVersionInput) {
  const targetPlanned = input.moveTo
    ? exists(db.select({ one: sql`1` }).from(version).where(plannedVersion(ctx, input.moveTo)))
    : undefined

  const stamp = new Date()
  const [released, moved] = await db.batch([
    db
      .update(version)
      .set({ status: 'released', releasedAt: stamp, notes: input.notes })
      .where(and(plannedVersion(ctx, input.versionId), targetPlanned))
      .returning({ id: version.id }),
    db.execute<{ task_id: string }>(sql`
      with moved as (
        update ${task}
        set version_id = ${input.moveTo}::uuid, updated_at = ${stamp}
        where project_id = ${ctx.projectId}
          and version_id = ${input.versionId}
          and deleted_at is null
          and status_id not in (
            select id from ${taskStatus} where project_id = ${ctx.projectId} and category = 'done'
          )
          and exists (
            select 1 from ${version} where id = ${input.versionId} and released_at = ${stamp}
          )
        returning id
      )
      insert into ${taskEvent} (project_id, task_id, actor_id, type, payload)
      select ${ctx.projectId}::uuid, moved.id, ${ctx.userId}, 'version_changed',
        jsonb_build_object('field', 'version', 'from', ${input.versionId}::text, 'to', ${input.moveTo}::text)
      from moved
      returning task_id
    `),
  ])

  if (released.length === 0) {
    return fail(
      input.moveTo
        ? 'This version or the target version changed in the meantime. Reload the page.'
        : 'This version changed in the meantime. Reload the page.',
    )
  }
  return { ok: true as const, moved: moved.rows.length }
}

// Unrelease (D-14, BR-044): an admin's way out of a wrong release. The version is planned again, so its tasks and
// notes can change; the tasks moved out at the release stay where they went.
export async function unreleaseVersion(ctx: ProjectContext, versionId: string) {
  const updated = await db
    .update(version)
    .set({ status: 'planned', releasedAt: null })
    .where(
      and(
        eq(version.id, versionId),
        eq(version.projectId, ctx.projectId),
        eq(version.status, 'released'),
      ),
    )
    .returning({ id: version.id })
  return updated.length > 0 ? { ok: true as const } : changed()
}
