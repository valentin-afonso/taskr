// Gantt on a real database (P-05, P-27, P-28 → D-60): dated and unscheduled tasks, milestones in the viewer's time
// zone, start ≤ due checked by the server and by the database, target dates of versions.
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { datesOrderMessage } from '#/features/tasks/task.rules'
import { editVersionTargetDate } from '#/features/versions/server/versions'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task, version } from '#/server/db/schema'

import { findGantt } from './gantt'
import { editTask } from './tasks'

const f = createFixtures()
let admin: ProjectContext
let assigneeId: string
const t = { both: '', dueOnly: '', startOnly: '', none: '', deleted: '', other: '' }
const v = { planned: '', released: '', noDate: '' }

async function dated(
  projectId: string,
  statusId: string,
  startDate: string | null,
  dueDate: string | null,
  fields: { assigneeId?: string } = {},
) {
  const id = await f.task(projectId, statusId, fields)
  await db.update(task).set({ startDate, dueDate }).where(eq(task.id, id))
  return id
}

beforeAll(async () => {
  const ws = await f.workspace('gantt')
  const ownerId = await f.user('gantt-owner')
  assigneeId = await f.user('gantt-assignee')
  await f.member(ws.id, ownerId, 'owner')
  const assigneeMember = await f.member(ws.id, assigneeId, 'member')
  const projectId = await f.project(ws.id, 'GNT')
  await f.projectMember(projectId, assigneeMember, 'member')
  admin = { userId: ownerId, projectId, role: 'admin' }
  const otherProject = await f.project(ws.id, 'GNX')

  const todo = await f.status(projectId, 'todo')
  t.both = await dated(projectId, todo, '2026-11-10', '2026-11-20')
  t.dueOnly = await dated(projectId, todo, null, '2026-11-05')
  t.startOnly = await dated(projectId, todo, '2026-11-12', null, { assigneeId })
  t.none = await dated(projectId, todo, null, null)
  t.deleted = await dated(projectId, todo, '2026-11-01', '2026-11-02')
  await db.update(task).set({ deletedAt: new Date() }).where(eq(task.id, t.deleted))
  t.other = await dated(otherProject, await f.status(otherProject, 'todo'), '2026-11-01', null)

  v.planned = await f.version(projectId, '1.1.0')
  v.noDate = await f.version(projectId, '1.2.0')
  v.released = await f.version(projectId, '1.0.0', 'released')
  // 23:30 UTC: still the 14th in UTC, already the 15th in Paris.
  await db
    .update(version)
    .set({ releasedAt: new Date('2026-11-14T23:30:00Z'), targetDate: '2026-11-01' })
    .where(eq(version.id, v.released))
})

afterAll(() => f.cleanup())

describe('findGantt', () => {
  it('lists the live dated tasks of the project, soonest first', async () => {
    const gantt = await findGantt(admin, {}, 'UTC')
    expect(gantt.tasks.map((row) => row.id)).toEqual([t.dueOnly, t.both, t.startOnly])
    expect(gantt.hasMore).toBe(false)
    expect(gantt.tasks[1]).toMatchObject({ startDate: '2026-11-10', dueDate: '2026-11-20' })
  })

  it('lists the tasks without dates apart, with their total', async () => {
    const gantt = await findGantt(admin, {}, 'UTC')
    expect(gantt.unscheduled.tasks.map((row) => row.id)).toEqual([t.none])
    expect(gantt.unscheduled.total).toBe(1)
  })

  it('applies the filters to both lists', async () => {
    const gantt = await findGantt(admin, { assignee: assigneeId }, 'UTC')
    expect(gantt.tasks.map((row) => row.id)).toEqual([t.startOnly])
    expect(gantt.unscheduled).toEqual({ tasks: [], total: 0 })
  })

  it('places released versions at their release day in the viewer time zone, planned ones at their target', async () => {
    expect(await editVersionTargetDate(admin, v.planned, '2026-12-01')).toEqual({ ok: true })
    const utc = await findGantt(admin, {}, 'UTC')
    expect(utc.milestones).toEqual([
      { id: v.released, name: '1.0.0', day: '2026-11-14', released: true },
      { id: v.planned, name: '1.1.0', day: '2026-12-01', released: false },
    ])
    const paris = await findGantt(admin, {}, 'Europe/Paris')
    expect(paris.milestones[0].day).toBe('2026-11-15')
  })

  it('gives today in the viewer time zone', async () => {
    const gantt = await findGantt(admin, {}, 'UTC')
    expect(gantt.today).toBe(new Date().toISOString().slice(0, 10))
  })
})

describe('target dates of versions (P-27 → D-60)', () => {
  it('can be removed while planned, not changed once released', async () => {
    expect(await editVersionTargetDate(admin, v.noDate, '2027-01-15')).toEqual({ ok: true })
    expect(await editVersionTargetDate(admin, v.noDate, null)).toEqual({ ok: true })
    const [row] = await db
      .select({ targetDate: version.targetDate })
      .from(version)
      .where(eq(version.id, v.noDate))
    expect(row.targetDate).toBeNull()
    expect(await editVersionTargetDate(admin, v.released, '2026-11-02')).toMatchObject({
      ok: false,
    })
  })
})

describe('start ≤ due (P-28 → D-60)', () => {
  it('moves both dates of a bar in one change', async () => {
    expect(
      await editTask(admin, {
        taskId: t.both,
        changes: { startDate: '2026-11-21', dueDate: '2026-12-01' },
      }),
    ).toEqual({ ok: true })
  })

  it('refuses a due date before the stored start, and a start after the stored due date', async () => {
    expect(await editTask(admin, { taskId: t.both, changes: { dueDate: '2026-11-20' } })).toEqual({
      ok: false,
      error: datesOrderMessage,
    })
    expect(
      await editTask(admin, { taskId: t.dueOnly, changes: { startDate: '2026-11-06' } }),
    ).toEqual({ ok: false, error: datesOrderMessage })
    expect(
      await editTask(admin, { taskId: t.dueOnly, changes: { startDate: '2026-11-05' } }),
    ).toEqual({ ok: true })
  })

  it('is enforced by the database too', async () => {
    await expect(
      db
        .update(task)
        .set({ startDate: '2026-11-30', dueDate: '2026-11-01' })
        .where(eq(task.id, t.none)),
    ).rejects.toThrow()
  })
})
