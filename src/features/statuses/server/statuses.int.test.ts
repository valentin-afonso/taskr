// Kanban columns on a real database: order keys (P-04), category lock (P-32), delete with transfer (D-43).
import { and, asc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task, taskEvent, taskStatus } from '#/server/db/schema'

import { addStatus, dropStatus, editStatus, findStatuses, reorderStatus } from './statuses'

const f = createFixtures()
let ctx: ProjectContext
let other: ProjectContext

const names = async () => (await findStatuses(ctx)).map((s) => s.name)
const idOf = async (name: string) => {
  const row = (await findStatuses(ctx)).find((s) => s.name === name)
  if (!row) throw new Error(`no column ${name}`)
  return row.id
}

beforeAll(async () => {
  const ws = await f.workspace('statuses')
  const userId = await f.user('statuses-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'COL'), role: 'admin' }
  other = { userId, projectId: await f.project(ws.id, 'OTH'), role: 'admin' }
  for (const [name, category] of [
    ['Todo', 'todo'],
    ['Doing', 'in_progress'],
    ['Done', 'done'],
  ] as const) {
    await addStatus(ctx, { name, color: 'gray', category })
  }
})

afterAll(() => f.cleanup())

describe('order (P-04)', () => {
  it('appends new columns and moves one between two neighbors', async () => {
    expect(await names()).toEqual(['Todo', 'Doing', 'Done'])
    await reorderStatus(ctx, {
      statusId: await idOf('Done'),
      previousId: await idOf('Todo'),
      nextId: await idOf('Doing'),
    })
    expect(await names()).toEqual(['Todo', 'Done', 'Doing'])
    await reorderStatus(ctx, {
      statusId: await idOf('Done'),
      previousId: await idOf('Doing'),
      nextId: null,
    })
    expect((await names()).at(-1)).toBe('Done')
  })

  it('ignores columns of another project', async () => {
    const foreign = (await addStatus(other, { name: 'X', color: 'red', category: 'todo' })).id
    expect(
      await reorderStatus(ctx, { statusId: foreign, previousId: null, nextId: null }),
    ).toMatchObject({ ok: false })
  })
})

describe('category lock (P-32)', () => {
  it('changes the category of an empty column', async () => {
    const id = (await addStatus(ctx, { name: 'Empty', color: 'gray', category: 'todo' })).id
    expect(
      await editStatus(ctx, { statusId: id, name: 'Empty', color: 'blue', category: 'done' }),
    ).toEqual({ ok: true })
  })

  it('refuses it when the column holds tasks, but still renames it', async () => {
    const id = await idOf('Doing')
    await f.task(ctx.projectId, id)
    expect(
      await editStatus(ctx, { statusId: id, name: 'Doing', color: 'gray', category: 'done' }),
    ).toMatchObject({ ok: false })
    expect(
      await editStatus(ctx, {
        statusId: id,
        name: 'In progress',
        color: 'amber',
        category: 'in_progress',
      }),
    ).toEqual({ ok: true })
  })
})

describe('dropStatus (D-43)', () => {
  it('deletes an empty column', async () => {
    const id = (await addStatus(ctx, { name: 'Temp', color: 'gray', category: 'todo' })).id
    expect(await dropStatus(ctx, { statusId: id, targetId: null })).toEqual({ ok: true })
    expect(await names()).not.toContain('Temp')
  })

  it('needs a target of the same category when the column holds tasks', async () => {
    const review = (
      await addStatus(ctx, { name: 'Review', color: 'violet', category: 'in_progress' })
    ).id
    await f.task(ctx.projectId, review)
    expect(await dropStatus(ctx, { statusId: review, targetId: null })).toMatchObject({ ok: false })
    expect(await dropStatus(ctx, { statusId: review, targetId: await idOf('Todo') })).toMatchObject(
      { ok: false },
    )
    expect(await names()).toContain('Review')
  })

  it('moves the tasks after those of the target, in order, with an event each, then deletes', async () => {
    const source = await idOf('Review')
    const target = await idOf('In progress')
    // Source already has one task at 'a0'; add two more around it.
    await f.task(ctx.projectId, source, { position: 'Zz' })
    await f.task(ctx.projectId, source, { position: 'a1' })
    const sourceTasks = await db
      .select({ id: task.id })
      .from(task)
      .where(eq(task.statusId, source))
      .orderBy(asc(task.position))
    const targetTasks = await db.select({ id: task.id }).from(task).where(eq(task.statusId, target))

    expect(await dropStatus(ctx, { statusId: source, targetId: target })).toEqual({ ok: true })

    const after = await db
      .select({ id: task.id })
      .from(task)
      .where(eq(task.statusId, target))
      .orderBy(asc(task.position))
    expect(after.map((t) => t.id)).toEqual([
      ...targetTasks.map((t) => t.id),
      ...sourceTasks.map((t) => t.id),
    ])
    const events = await db
      .select({ taskId: taskEvent.taskId, actorId: taskEvent.actorId, payload: taskEvent.payload })
      .from(taskEvent)
      .where(and(eq(taskEvent.projectId, ctx.projectId), eq(taskEvent.type, 'status_changed')))
    expect(events).toHaveLength(sourceTasks.length)
    expect(events[0]).toMatchObject({
      actorId: ctx.userId,
      payload: { field: 'status', from: source, to: target },
    })
    expect(await db.$count(taskStatus, eq(taskStatus.id, source))).toBe(0)
  })

  it('refuses a column of another project', async () => {
    expect(await dropStatus(other, { statusId: await idOf('Todo'), targetId: null })).toMatchObject(
      { ok: false },
    )
    expect(await names()).toContain('Todo')
  })
})
