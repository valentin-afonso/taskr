// Project statistics on a real database (D-28, BR-182).
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { addDays, mondayOf, todayIn } from '#/features/activity/activity.rules'
import type { ProjectContext } from '#/features/projects/server/project-access'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task } from '#/server/db/schema'

import { findProjectStats } from './stats'

const f = createFixtures()
const today = todayIn('UTC')
let ctx: ProjectContext
const s = { todo: '', doing: '', done: '', empty: '' }

async function addTask(statusId: string, fields: Partial<typeof task.$inferInsert> = {}) {
  const id = await f.task(ctx.projectId, statusId)
  if (Object.keys(fields).length > 0) await db.update(task).set(fields).where(eq(task.id, id))
  return id
}

beforeAll(async () => {
  const ws = await f.workspace('stats')
  const userId = await f.user('stats-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'STA'), role: 'admin' }
  s.todo = await f.status(ctx.projectId, 'todo')
  s.doing = await f.status(ctx.projectId, 'in_progress')
  s.done = await f.status(ctx.projectId, 'done')
  s.empty = await f.status(ctx.projectId, 'todo')

  await addTask(s.todo, { dueDate: addDays(today, -3), title: 'late', assigneeId: userId })
  await addTask(s.doing, { dueDate: addDays(today, -1), type: 'fix', title: 'later' })
  await addTask(s.todo, { dueDate: today, title: 'due today' })
  await addTask(s.done, { dueDate: addDays(today, -10), title: 'done late' })
  await addTask(s.todo, { dueDate: addDays(today, -20), deletedAt: new Date(), title: 'deleted' })
  const done = await addTask(s.done, { type: 'fix' })

  const thisMonday = mondayOf(today)
  for (const [daysAgo, taskId] of [
    [0, done],
    [0, done],
    [7, done],
    [7 * 12, done], // 13 weeks ago: outside the 12 weeks
  ] as const) {
    await f.event(ctx.projectId, taskId, 'completed', {
      actorId: userId,
      createdAt: new Date(`${addDays(thisMonday, -daysAgo)}T12:00:00Z`),
    })
  }
})

afterAll(() => f.cleanup())

describe('project stats (BR-182)', () => {
  it('counts live tasks per column (empty ones included) and per type', async () => {
    const stats = await findProjectStats(ctx, 'UTC')
    expect(stats.today).toBe(today)
    const byStatus = Object.fromEntries(stats.byStatus.map((r) => [r.id, r.count]))
    expect(byStatus).toEqual({ [s.todo]: 2, [s.doing]: 1, [s.done]: 2, [s.empty]: 0 })
    const byType = Object.fromEntries(stats.byType.map((r) => [r.type, r.count]))
    expect(byType).toEqual({ feat: 3, fix: 2 })
  })

  it('lists overdue tasks: due before today, not done, not deleted, soonest first', async () => {
    const { overdue } = await findProjectStats(ctx, 'UTC')
    expect(overdue.total).toBe(2)
    expect(overdue.tasks.map((t) => t.title)).toEqual(['late', 'later'])
    expect(overdue.tasks[0].assigneeName).toBe('itest stats-admin')
    expect(overdue.tasks[1].assigneeName).toBeNull()
  })

  it('counts distinct tasks completed per week over 12 weeks', async () => {
    const { velocity } = await findProjectStats(ctx, 'UTC')
    expect(velocity).toHaveLength(12)
    expect(velocity.at(-1)).toEqual({ week: mondayOf(today), count: 1 })
    expect(velocity.at(-2)).toEqual({ week: addDays(mondayOf(today), -7), count: 1 })
    expect(velocity.reduce((sum, w) => sum + w.count, 0)).toBe(2)
  })
})
