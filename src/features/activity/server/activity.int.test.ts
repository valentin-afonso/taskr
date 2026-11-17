// Contribution grids on a real database: what counts (D-16, O-12 → D-58), per day in the viewer's time zone (D-23),
// the user grid's credit (D-08, O-13 → D-58) and confidentiality (D-12).

import { and, eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { activityWindow } from '#/features/activity/activity.rules'
import type { ProjectContext } from '#/features/projects/server/project-access'
import { addDays, todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { organization, project } from '#/server/db/schema'
import { findProjectActivity, projectsTrendQuery, userActivityQuery } from './activity'

const f = createFixtures()
const today = todayIn('UTC')
const at = (daysAgo: number, time = '12:00:00') => new Date(`${addDays(today, -daysAgo)}T${time}Z`)
const day = (daysAgo: number) => addDays(today, -daysAgo)

const people = { admin: '', dev: '', outsider: '', viewer: '' }
let ctx: ProjectContext
let other = '' // second project of the workspace, hidden from `viewer`
let wsSlug = ''

beforeAll(async () => {
  const ws = await f.workspace('activity')
  wsSlug = ws.slug
  people.admin = await f.user('activity-admin')
  people.dev = await f.user('activity-dev')
  people.viewer = await f.user('activity-viewer')
  people.outsider = await f.user('activity-outsider')
  await f.member(ws.id, people.admin, 'owner')
  const devMember = await f.member(ws.id, people.dev, 'member')
  const viewerMember = await f.member(ws.id, people.viewer, 'member')

  ctx = { userId: people.admin, projectId: await f.project(ws.id, 'ACT'), role: 'admin' }
  other = await f.project(ws.id, 'HID')
  await f.projectMember(ctx.projectId, devMember, 'member')
  await f.projectMember(other, devMember, 'member')
  await f.projectMember(ctx.projectId, viewerMember, 'member')

  const todo = await f.status(ctx.projectId)
  const a = await f.task(ctx.projectId, todo)
  const b = await f.task(ctx.projectId, todo)
  const c = await f.task(ctx.projectId, todo)

  // 2 days ago: a three times and b once → 2 tasks.
  await f.event(ctx.projectId, a, 'created', {
    actorId: people.admin,
    createdAt: at(2, '09:00:00'),
  })
  await f.event(ctx.projectId, a, 'updated', {
    actorId: people.admin,
    createdAt: at(2, '10:00:00'),
  })
  await f.event(ctx.projectId, a, 'commented', { actorId: people.dev, createdAt: at(2) })
  await f.event(ctx.projectId, b, 'status_changed', { actorId: people.dev, createdAt: at(2) })
  // 5 days ago: only a system event (unassignment, D-42) → nothing.
  await f.event(ctx.projectId, c, 'assigned', { actorId: null, createdAt: at(5) })
  // Late evening in UTC, already the next day in Paris.
  await f.event(ctx.projectId, c, 'updated', {
    actorId: people.admin,
    createdAt: at(8, '23:30:00'),
  })
  // Before the window.
  await f.event(ctx.projectId, c, 'updated', { actorId: people.admin, createdAt: at(400) })

  // Completions credited to dev: twice for a (two days, O-13), twice on the same day for b, once in the hidden
  // project.
  for (const [taskId, daysAgo] of [
    [a, 3],
    [a, 1],
    [b, 1],
    [b, 1],
  ] as const) {
    await f.event(ctx.projectId, taskId, 'completed', {
      actorId: people.admin,
      creditedUserId: people.dev,
      createdAt: at(daysAgo),
    })
  }
  const hiddenStatus = await f.status(other)
  const hidden = await f.task(other, hiddenStatus)
  await f.event(other, hidden, 'completed', {
    actorId: people.dev,
    creditedUserId: people.dev,
    createdAt: at(1),
  })
})

afterAll(() => f.cleanup())

describe('project grid (BR-160)', () => {
  it('counts distinct tasks per day, events by people only, within the year', async () => {
    const activity = await findProjectActivity(ctx, 'UTC')
    expect(activity.end).toBe(today)
    expect(activity.start).toBe(activityWindow(today).start)
    const byDay = Object.fromEntries(activity.days.map((d) => [d.day, d.count]))
    expect(byDay[day(2)]).toBe(2)
    expect(byDay[day(5)]).toBeUndefined()
    expect(byDay[day(8)]).toBe(1)
    // The completions of a and b, 1 and 3 days ago, count too.
    expect(byDay[day(1)]).toBe(2)
    expect(byDay[day(3)]).toBe(1)
    expect(activity.total).toBe(6)
  })

  it('puts days in the viewer time zone', async () => {
    const activity = await findProjectActivity(ctx, 'Europe/Paris')
    const days = activity.days.map((d) => d.day)
    expect(days).toContain(day(7))
    expect(days).not.toContain(day(8))
  })
})

describe('user grid (BR-162 to BR-164)', () => {
  const window = activityWindow(today)
  const grid = async (viewerId: string, scope?: Parameters<typeof userActivityQuery>[0]['scope']) =>
    Object.fromEntries(
      (
        await userActivityQuery({ viewerId, targetId: people.dev, timeZone: 'UTC', window, scope })
      ).map((d) => [d.day, d.count]),
    )

  it('counts each completion on its day, once per task and day (O-13)', async () => {
    expect(await grid(people.admin)).toEqual({ [day(3)]: 1, [day(1)]: 3 })
  })

  it('only shows the projects the viewer can see (D-12)', async () => {
    expect(await grid(people.viewer)).toEqual({ [day(3)]: 1, [day(1)]: 2 })
    expect(await grid(people.outsider)).toEqual({})
  })

  it('shows one own grid across all projects, filterable by project (BR-163)', async () => {
    expect(await grid(people.dev)).toEqual({ [day(3)]: 1, [day(1)]: 3 })
    const scope = and(eq(organization.slug, wsSlug), eq(project.key, 'HID'))
    expect(await grid(people.dev, scope)).toEqual({ [day(1)]: 1 })
  })
})

describe('activity trend of the project cards (2026-11-17)', () => {
  const trend = async (timeZone: string) => {
    const rows = await projectsTrendQuery(
      db
        .select({ id: project.id })
        .from(project)
        .where(inArray(project.id, [ctx.projectId, other])),
      timeZone,
      today,
    )
    return (projectId: string) =>
      Object.fromEntries(
        rows.filter((r) => r.projectId === projectId).map((r) => [r.weeksAgo, r.count]),
      )
  }

  it('counts distinct tasks touched by people per rolling week and project', async () => {
    const byWeek = await trend('UTC')
    // Last 7 days: a and b (1 to 3 days ago). The week before: c (8 days ago). The system event 5 days ago and the
    // event 400 days ago do not count.
    expect(byWeek(ctx.projectId)).toEqual({ 0: 2, 1: 1 })
    expect(byWeek(other)).toEqual({ 0: 1 })
  })

  it('puts days in the viewer time zone', async () => {
    // 8 days ago at 23:30 UTC is 7 days ago in Paris: still the week before.
    expect((await trend('Europe/Paris'))(ctx.projectId)).toEqual({ 0: 2, 1: 1 })
    // 8 days ago at 23:30 UTC is 8 days ago in New York, and the events of 1 to 3 days ago at noon stay on their day.
    expect((await trend('America/New_York'))(ctx.projectId)).toEqual({ 0: 2, 1: 1 })
  })
})
