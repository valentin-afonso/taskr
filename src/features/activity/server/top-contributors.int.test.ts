// Top contributors of the project overview on a real database (D-69): who is ranked (current access only), the
// credit and count of the user grid (D-08, BR-168), the 30-day window in the viewer's calendar (D-23).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ProjectAccess } from '#/features/projects/server/project-access'
import { addDays, todayIn } from '#/lib/days'
import { createFixtures } from '#/server/db/fixtures'
import { findTopContributors } from './activity'

const f = createFixtures()
const today = todayIn('UTC')
const at = (daysAgo: number, time = '12:00:00') => new Date(`${addDays(today, -daysAgo)}T${time}Z`)

const people = { owner: '', dev: '', tester: '', viewer: '', outsider: '' }
let access: ProjectAccess

beforeAll(async () => {
  const ws = await f.workspace('top')
  people.owner = await f.user('top-owner')
  people.dev = await f.user('top-dev')
  people.tester = await f.user('top-tester')
  people.viewer = await f.user('top-viewer')
  people.outsider = await f.user('top-outsider')
  // The owner sees every project without a project role (BR-003); the outsider is in the workspace, not the project.
  await f.member(ws.id, people.owner, 'owner')
  const devMember = await f.member(ws.id, people.dev, 'member')
  const testerMember = await f.member(ws.id, people.tester, 'member')
  const viewerMember = await f.member(ws.id, people.viewer, 'member')
  await f.member(ws.id, people.outsider, 'member')

  const projectId = await f.project(ws.id, 'TOP')
  await f.projectMember(projectId, devMember, 'member')
  await f.projectMember(projectId, testerMember, 'member')
  await f.projectMember(projectId, viewerMember, 'member')
  access = {
    userId: people.viewer,
    projectId,
    role: 'member',
    workspaceId: ws.id,
    memberId: viewerMember,
    workspaceRole: 'member',
    key: 'TOP',
    name: 'itest TOP',
  }

  const status = await f.status(projectId)
  const [a, b, c, d] = [
    await f.task(projectId, status),
    await f.task(projectId, status),
    await f.task(projectId, status),
    await f.task(projectId, status),
  ]
  const complete = (taskId: string, credited: string, daysAgo: number, time?: string) =>
    f.event(projectId, taskId, 'completed', {
      actorId: credited,
      creditedUserId: credited,
      createdAt: at(daysAgo, time),
    })

  // dev: a twice the same day (counted once, BR-168), b another day → 2. Before the window: not counted.
  await complete(a, people.dev, 1)
  await complete(a, people.dev, 1)
  await complete(b, people.dev, 2)
  await complete(c, people.dev, 40)
  // tester and owner: 1 each; the tester touched more tasks, so ranks first.
  await complete(c, people.tester, 3)
  await complete(d, people.owner, 0)
  await f.event(projectId, a, 'commented', { actorId: people.tester, createdAt: at(4) })
  await f.event(projectId, b, 'commented', { actorId: people.tester, createdAt: at(4) })
  // The outsider has no access to the project: never ranked, whatever their credit.
  for (const t of [a, b, c, d]) await complete(t, people.outsider, 5)
  // The first day of the window in Paris, the day before it in UTC (30 days ago at 23:30 UTC).
  await complete(d, people.viewer, 30, '23:30:00')
})

afterAll(() => f.cleanup())

describe('findTopContributors (D-69)', () => {
  it('ranks the people with access by tasks done, then tasks touched', async () => {
    const result = await findTopContributors(access, 'UTC')
    expect(result.top.map((c) => [c.userId, c.rank, c.done])).toEqual([
      [people.dev, 1, 2],
      [people.tester, 2, 1],
      [people.owner, 3, 1],
    ])
    // The tester completed c and commented on a and b; the owner only completed d.
    expect(result.top[1].touched).toBe(3)
    expect(result.top[2].touched).toBe(1)
    expect(result.top[0].days).toHaveLength(30)
    expect(result.top[0].days.at(-2)).toBe(1)
    // The viewer completed nothing in the UTC window: no "You" line.
    expect(result.you).toBeNull()
  })

  it('counts days in the viewer calendar, and shows the viewer below the top', async () => {
    const result = await findTopContributors(access, 'Europe/Paris')
    expect(result.you).toMatchObject({ userId: people.viewer, rank: 4, done: 1 })
    expect(result.you?.days[0]).toBe(1)
  })
})
