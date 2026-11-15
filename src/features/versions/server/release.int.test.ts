// Release and unrelease on a real database (D-14, D-21, BR-044, BR-045), release notes (D-56).
import { and, asc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { editTask } from '#/features/tasks/server/tasks'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task, taskEvent, version } from '#/server/db/schema'

import {
  editVersionNotes,
  findReleasePreview,
  findVersions,
  releaseVersion,
  unreleaseVersion,
} from './versions'

const f = createFixtures()
let ctx: ProjectContext
let other: ProjectContext
const s = { todo: '', doing: '', done: '' }

const versionOf = async (taskId: string) =>
  (await db.select({ id: task.versionId }).from(task).where(eq(task.id, taskId)))[0].id

const versionRow = async (id: string) =>
  (
    await db
      .select({ status: version.status, releasedAt: version.releasedAt, notes: version.notes })
      .from(version)
      .where(eq(version.id, id))
  )[0]

const versionEvents = (taskId: string) =>
  db
    .select({ type: taskEvent.type, actorId: taskEvent.actorId, payload: taskEvent.payload })
    .from(taskEvent)
    .where(and(eq(taskEvent.taskId, taskId), eq(taskEvent.type, 'version_changed')))
    .orderBy(asc(taskEvent.id))

beforeAll(async () => {
  const ws = await f.workspace('release')
  const userId = await f.user('release-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'REL'), role: 'admin' }
  other = { userId, projectId: await f.project(ws.id, 'RLO'), role: 'admin' }
  s.todo = await f.status(ctx.projectId, 'todo')
  s.doing = await f.status(ctx.projectId, 'in_progress')
  s.done = await f.status(ctx.projectId, 'done')
})

afterAll(() => f.cleanup())

describe('release (D-21)', () => {
  it('moves the unfinished tasks to the target version, with one event each, and locks the version', async () => {
    const v1 = await f.version(ctx.projectId, '1.0.0')
    const v2 = await f.version(ctx.projectId, '1.1.0')
    const done = await f.task(ctx.projectId, s.done, { versionId: v1 })
    const todo = await f.task(ctx.projectId, s.todo, { versionId: v1 })
    const doing = await f.task(ctx.projectId, s.doing, { versionId: v1 })
    const deleted = await f.task(ctx.projectId, s.todo, { versionId: v1 })
    await db.update(task).set({ deletedAt: new Date() }).where(eq(task.id, deleted))

    const preview = await findReleasePreview(ctx, v1)
    expect(preview).toMatchObject({ ok: true, total: 2 })
    if (!preview.ok) throw new Error(preview.error)
    expect(preview.tasks.map((t) => t.id).sort()).toEqual([todo, doing].sort())

    expect(
      await releaseVersion(ctx, { versionId: v1, moveTo: v2, notes: 'First **release**' }),
    ).toEqual({
      ok: true,
      moved: 2,
    })

    expect(await versionOf(done)).toBe(v1)
    expect(await versionOf(todo)).toBe(v2)
    expect(await versionOf(doing)).toBe(v2)
    // A soft-deleted task is not moved: it stays in the version (and cannot be restored into it, D-53).
    expect(await versionOf(deleted)).toBe(v1)

    expect(await versionEvents(todo)).toEqual([
      {
        type: 'version_changed',
        actorId: ctx.userId,
        payload: { field: 'version', from: v1, to: v2 },
      },
    ])
    expect(await versionEvents(done)).toEqual([])

    const row = await versionRow(v1)
    expect(row.status).toBe('released')
    expect(row.releasedAt).toBeInstanceOf(Date)
    expect(row.notes).toBe('First **release**')

    // Locked (D-45): its done task can no longer change.
    const edit = await editTask(ctx, { taskId: done, changes: { title: 'Changed' } })
    expect(edit).toMatchObject({ ok: false })
  })

  it('moves the unfinished tasks to the backlog when asked', async () => {
    const v = await f.version(ctx.projectId, '2.0.0')
    const todo = await f.task(ctx.projectId, s.todo, { versionId: v })
    expect(await releaseVersion(ctx, { versionId: v, moveTo: null, notes: '' })).toEqual({
      ok: true,
      moved: 1,
    })
    expect(await versionOf(todo)).toBeNull()
    expect((await versionEvents(todo))[0]?.payload).toEqual({ field: 'version', from: v, to: null })
  })

  it('refuses a released version, a released target, or a version of another project', async () => {
    const released = await f.version(ctx.projectId, '0.1.0', 'released')
    const planned = await f.version(ctx.projectId, '3.0.0')
    const todo = await f.task(ctx.projectId, s.todo, { versionId: planned })

    expect(
      await releaseVersion(ctx, { versionId: released, moveTo: null, notes: '' }),
    ).toMatchObject({ ok: false })
    expect(
      await releaseVersion(ctx, { versionId: planned, moveTo: released, notes: '' }),
    ).toMatchObject({ ok: false })
    expect(
      await releaseVersion(other, { versionId: planned, moveTo: null, notes: '' }),
    ).toMatchObject({ ok: false })
    expect(await findReleasePreview(ctx, released)).toMatchObject({ ok: false })

    // Nothing changed: still planned, its task untouched, no event.
    expect((await versionRow(planned)).status).toBe('planned')
    expect(await versionOf(todo)).toBe(planned)
    expect(await versionEvents(todo)).toEqual([])
  })

  it('releases once when two releases race', async () => {
    const v = await f.version(ctx.projectId, '4.0.0')
    const todo = await f.task(ctx.projectId, s.todo, { versionId: v })
    const results = await Promise.all([
      releaseVersion(ctx, { versionId: v, moveTo: null, notes: '' }),
      releaseVersion(ctx, { versionId: v, moveTo: null, notes: '' }),
    ])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(await versionEvents(todo)).toHaveLength(1)
  })
})

describe('unrelease (BR-044) and notes (D-56)', () => {
  it('makes a released version planned again; its tasks can change', async () => {
    const v = await f.version(ctx.projectId, '5.0.0')
    const done = await f.task(ctx.projectId, s.done, { versionId: v })
    await releaseVersion(ctx, { versionId: v, moveTo: null, notes: 'Notes' })

    expect(await unreleaseVersion(ctx, v)).toEqual({ ok: true })
    const row = await versionRow(v)
    expect(row).toMatchObject({ status: 'planned', releasedAt: null, notes: 'Notes' })
    expect(await editTask(ctx, { taskId: done, changes: { title: 'Fixed title' } })).toEqual({
      ok: true,
    })

    expect(await unreleaseVersion(ctx, v)).toMatchObject({ ok: false })
    expect(await unreleaseVersion(other, v)).toMatchObject({ ok: false })
  })

  it('edits the notes of a planned version only', async () => {
    const planned = await f.version(ctx.projectId, '6.0.0')
    const released = await f.version(ctx.projectId, '0.2.0', 'released')
    expect(await editVersionNotes(ctx, planned, '## Highlights')).toEqual({ ok: true })
    expect((await versionRow(planned)).notes).toBe('## Highlights')
    expect(await editVersionNotes(ctx, released, 'Changed')).toMatchObject({ ok: false })
    expect(await editVersionNotes(other, planned, 'Changed')).toMatchObject({ ok: false })
  })

  it('lists done and total tasks per version (BR-181)', async () => {
    const v = await f.version(ctx.projectId, '7.0.0')
    await f.task(ctx.projectId, s.done, { versionId: v })
    await f.task(ctx.projectId, s.todo, { versionId: v })
    await f.task(ctx.projectId, s.doing, { versionId: v })
    const row = (await findVersions(ctx)).find((x) => x.id === v)
    expect(row).toMatchObject({ taskCount: 3, doneCount: 1, notes: '' })
  })
})
