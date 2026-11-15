// Database rules that the schema enforces by itself: delete behaviors (D-41 to D-44), unassignment triggers
// (D-42), generated version name, "C" collation of ordering keys.
import { and, asc, eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { db } from './client.ts'
import { createFixtures } from './fixtures.ts'
import {
  member,
  projectMember,
  subtask,
  task,
  taskEvent,
  taskStatus,
  version,
} from './schema/index.ts'

const f = createFixtures()
let workspaceId = ''
let projectId = ''
let todo = ''

beforeAll(async () => {
  const ws = await f.workspace('schema')
  workspaceId = ws.id
  projectId = await f.project(workspaceId, 'SCH')
  todo = await f.status(projectId)
})

afterAll(() => f.cleanup())

const assigneeOf = async (taskId: string) => {
  const [row] = await db
    .select({ assigneeId: task.assigneeId })
    .from(task)
    .where(eq(task.id, taskId))
  return row.assigneeId
}

const assignedEvents = (taskId: string) =>
  db
    .select({ actorId: taskEvent.actorId, payload: taskEvent.payload })
    .from(taskEvent)
    .where(and(eq(taskEvent.taskId, taskId), eq(taskEvent.type, 'assigned')))

describe('O-05 / D-41: project roles hang on the workspace membership', () => {
  it('leaving the workspace removes the project roles', async () => {
    const userId = await f.user('leaver')
    const memberId = await f.member(workspaceId, userId, 'member')
    await f.projectMember(projectId, memberId, 'admin')

    await db.delete(member).where(eq(member.id, memberId))

    const rows = await db.select().from(projectMember).where(eq(projectMember.memberId, memberId))
    expect(rows).toHaveLength(0)
  })
})

describe('O-06 / D-42: losing access unassigns the tasks', () => {
  it('removed from the workspace → unassigned, with a system `assigned` event', async () => {
    const userId = await f.user('removed')
    const memberId = await f.member(workspaceId, userId, 'member')
    await f.projectMember(projectId, memberId, 'member')
    const taskId = await f.task(projectId, todo, { assigneeId: userId })

    await db.delete(member).where(eq(member.id, memberId))

    expect(await assigneeOf(taskId)).toBeNull()
    expect(await assignedEvents(taskId)).toEqual([
      { actorId: null, payload: { field: 'assignee', from: userId, to: null } },
    ])
  })

  it('workspace admin downgraded to member without a project role → unassigned', async () => {
    const userId = await f.user('downgraded')
    const memberId = await f.member(workspaceId, userId, 'admin')
    const taskId = await f.task(projectId, todo, { assigneeId: userId })

    await db.update(member).set({ role: 'member' }).where(eq(member.id, memberId))

    expect(await assigneeOf(taskId)).toBeNull()
  })

  it('workspace admin downgraded but still project member → stays assigned', async () => {
    const userId = await f.user('downgraded-kept')
    const memberId = await f.member(workspaceId, userId, 'admin')
    await f.projectMember(projectId, memberId, 'member')
    const taskId = await f.task(projectId, todo, { assigneeId: userId })

    await db.update(member).set({ role: 'member' }).where(eq(member.id, memberId))

    expect(await assigneeOf(taskId)).toBe(userId)
    expect(await assignedEvents(taskId)).toHaveLength(0)
  })

  it('removed from the project → unassigned', async () => {
    const userId = await f.user('pm-removed')
    const memberId = await f.member(workspaceId, userId, 'member')
    await f.projectMember(projectId, memberId, 'member')
    const taskId = await f.task(projectId, todo, { assigneeId: userId })

    await db
      .delete(projectMember)
      .where(and(eq(projectMember.projectId, projectId), eq(projectMember.memberId, memberId)))

    expect(await assigneeOf(taskId)).toBeNull()
  })

  it('removed from the project but workspace admin → stays assigned (still has access)', async () => {
    const userId = await f.user('pm-removed-admin')
    const memberId = await f.member(workspaceId, userId, 'admin')
    await f.projectMember(projectId, memberId, 'member')
    const taskId = await f.task(projectId, todo, { assigneeId: userId })

    await db
      .delete(projectMember)
      .where(and(eq(projectMember.projectId, projectId), eq(projectMember.memberId, memberId)))

    expect(await assigneeOf(taskId)).toBe(userId)
  })
})

describe('O-07 / D-43: a column with tasks cannot be deleted as is', () => {
  it('refuses the delete (RESTRICT), then accepts it once the tasks are moved', async () => {
    const doomed = await f.status(projectId)
    const taskId = await f.task(projectId, doomed)

    await expect(db.delete(taskStatus).where(eq(taskStatus.id, doomed))).rejects.toThrow()

    await db.update(task).set({ statusId: todo }).where(eq(task.id, taskId))
    await db.delete(taskStatus).where(eq(taskStatus.id, doomed))
    const rows = await db.select().from(taskStatus).where(eq(taskStatus.id, doomed))
    expect(rows).toHaveLength(0)
  })
})

describe('versions', () => {
  it('O-08 / D-44: deleting a version sends its tasks back to the backlog', async () => {
    const [v] = await db
      .insert(version)
      .values({ projectId, major: 9, minor: 0, patch: 0 })
      .returning({ id: version.id })
    const taskId = await f.task(projectId, todo, { versionId: v.id })

    await db.delete(version).where(eq(version.id, v.id))

    const [row] = await db
      .select({ versionId: task.versionId })
      .from(task)
      .where(eq(task.id, taskId))
    expect(row.versionId).toBeNull()
  })

  it('generates the name from the numbers and rejects a duplicate number', async () => {
    const [v] = await db
      .insert(version)
      .values({ projectId, major: 1, minor: 10, patch: 2 })
      .returning({ name: version.name })
    expect(v.name).toBe('1.10.2')

    await expect(
      db.insert(version).values({ projectId, major: 1, minor: 10, patch: 2 }),
    ).rejects.toThrow()
  })
})

describe('tasks', () => {
  it('rejects a duplicate number in the same project (D-20)', async () => {
    await f.task(projectId, todo)
    const [existing] = await db
      .select({ number: task.number })
      .from(task)
      .where(eq(task.projectId, projectId))
      .limit(1)
    await expect(
      db.insert(task).values({
        projectId,
        statusId: todo,
        number: existing.number,
        title: 'duplicate',
        type: 'fix',
        position: 'a1',
      }),
    ).rejects.toThrow()
  })
})

describe('ordering keys', () => {
  it('sort byte by byte ("C" collation): uppercase before lowercase', async () => {
    const taskId = await f.task(projectId, todo)
    const keys = ['a1', 'Zz', 'a0']
    await db.insert(subtask).values(keys.map((position) => ({ taskId, title: position, position })))

    const rows = await db
      .select({ position: subtask.position })
      .from(subtask)
      .where(inArray(subtask.taskId, [taskId]))
      .orderBy(asc(subtask.position))
    expect(rows.map((r) => r.position)).toEqual(['Zz', 'a0', 'a1'])
  })
})
