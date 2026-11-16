// Search of the command palette on a real database (D-64): visible projects only (BR-003, BR-004), live tasks only,
// by title or by key, exact key first, other workspaces never.
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task } from '#/server/db/schema'

import { searchTasks } from './search'

const f = createFixtures()
let admin: WorkspaceContext
let member: WorkspaceContext
const numbers: Record<string, number> = {}

async function addTask(projectId: string, statusId: string, title: string, deleted = false) {
  const id = await f.task(projectId, statusId)
  const [row] = await db
    .update(task)
    .set({ title, deletedAt: deleted ? new Date() : null })
    .where(eq(task.id, id))
    .returning({ number: task.number })
  numbers[title] = row.number
}

beforeAll(async () => {
  const ws = await f.workspace('search')
  const other = await f.workspace('search-other')
  const adminId = await f.user('search-admin')
  const memberId = await f.user('search-member')
  admin = {
    userId: adminId,
    workspaceId: ws.id,
    memberId: await f.member(ws.id, adminId, 'admin'),
    role: 'admin',
  }
  member = {
    userId: memberId,
    workspaceId: ws.id,
    memberId: await f.member(ws.id, memberId, 'member'),
    role: 'member',
  }

  // SEA: the member is in it. SEB: admins only. SEC: another workspace.
  const seA = await f.project(ws.id, 'SEA')
  const seB = await f.project(ws.id, 'SEB')
  const seC = await f.project(other.id, 'SEC')
  await f.projectMember(seA, member.memberId, 'member')
  const [a, b, c] = await Promise.all([f.status(seA), f.status(seB), f.status(seC)])

  await addTask(seA, a, 'Fix the login page')
  await addTask(seA, a, 'Login with 100% less pain')
  await addTask(seA, a, 'Deleted login task', true)
  await addTask(seB, b, 'Secret login rework')
  await addTask(seC, c, 'Login elsewhere')
})

afterAll(() => f.cleanup())

describe('palette search (D-64)', () => {
  it('finds live tasks by title, case-insensitive, in every visible project', async () => {
    const titles = (await searchTasks(admin, 'LOGIN')).map((t) => t.title).sort()
    expect(titles).toEqual([
      'Fix the login page',
      'Login with 100% less pain',
      'Secret login rework',
    ])
  })

  it('only searches the projects a workspace member belongs to (BR-004)', async () => {
    const results = await searchTasks(member, 'login')
    expect(results.map((t) => t.projectKey)).toEqual(['SEA', 'SEA'])
  })

  it('never returns deleted tasks or tasks of another workspace', async () => {
    expect(await searchTasks(admin, 'deleted')).toEqual([])
    expect(await searchTasks(admin, 'elsewhere')).toEqual([])
  })

  it('treats % and _ as plain characters', async () => {
    const results = await searchTasks(admin, '100%')
    expect(results.map((t) => t.title)).toEqual(['Login with 100% less pain'])
    expect(await searchTasks(admin, '_')).toEqual([])
  })

  it('finds a task by its key, in its project only, with its status', async () => {
    const n = numbers['Secret login rework']
    const [hit] = await searchTasks(admin, `seb-${n}`)
    expect(hit).toMatchObject({ projectKey: 'SEB', number: n, title: 'Secret login rework' })
    expect(hit.statusName).toMatch(/^todo-/)
    // The member cannot see SEB, so its key finds nothing.
    expect(await searchTasks(member, `SEB-${n}`)).toEqual([])
  })

  it('finds a task by its number, the exact match first', async () => {
    const n = numbers['Fix the login page']
    const results = await searchTasks(member, `#${n}`)
    expect(results[0]).toMatchObject({ projectKey: 'SEA', number: n })
  })
})
