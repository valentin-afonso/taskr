// Tasks on a real database: numbering (D-20), history events (D-16), completion credit (D-08), lock of released
// versions (D-45), soft delete and restore (D-22, D-17), sub-tasks and comments with their limits (D-52).
import { and, asc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { maxCommentsPerTask, maxSubtasksPerTask, taskTypes } from '#/features/tasks/task.rules'
import type { CreateTaskInput } from '#/features/tasks/task.schemas'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { comment, subtask, tag, task, taskEvent, taskType } from '#/server/db/schema'

import { addComment, dropComment, findComments } from './comments'
import { addSubtask, dropSubtask, editSubtask } from './subtasks'
import { addTask, editTask, findTask, findTasks, restoreTask, softDeleteTask } from './tasks'

const f = createFixtures()
let admin: ProjectContext
let member: ProjectContext
let other: ProjectContext
let outsiderId: string
const s = { todo: '', doing: '', done: '', otherTodo: '' }
const v = { planned: '', released: '' }
let tagUi: string
let tagOther: string

const input = (fields: Partial<CreateTaskInput> = {}): CreateTaskInput => ({
  title: 'A task',
  description: '',
  type: 'feat',
  statusId: s.todo,
  versionId: null,
  assigneeId: null,
  tagIds: [],
  startDate: null,
  dueDate: null,
  ...fields,
})

async function create(ctx: ProjectContext, fields: Partial<CreateTaskInput> = {}) {
  const result = await addTask(ctx, input(fields))
  if (!result.ok) throw new Error(result.error)
  const row = await findTask(ctx, result.number)
  if (!row) throw new Error('task not found')
  return row
}

const eventsOf = (taskId: string) =>
  db
    .select({
      type: taskEvent.type,
      payload: taskEvent.payload,
      credited: taskEvent.creditedUserId,
    })
    .from(taskEvent)
    .where(eq(taskEvent.taskId, taskId))
    .orderBy(asc(taskEvent.id))

beforeAll(async () => {
  const ws = await f.workspace('tasks')
  const ownerId = await f.user('tasks-owner')
  const memberId = await f.user('tasks-member')
  outsiderId = await f.user('tasks-outsider')
  await f.member(ws.id, ownerId, 'owner')
  const memberRow = await f.member(ws.id, memberId, 'member')
  // Workspace member without a project role: cannot be assigned (D-09).
  await f.member(ws.id, outsiderId, 'member')

  const projectId = await f.project(ws.id, 'TSK')
  await f.projectMember(projectId, memberRow, 'member')
  admin = { userId: ownerId, projectId, role: 'admin' }
  member = { userId: memberId, projectId, role: 'member' }
  other = { userId: ownerId, projectId: await f.project(ws.id, 'OTH'), role: 'admin' }

  s.todo = await f.status(projectId, 'todo')
  s.doing = await f.status(projectId, 'in_progress')
  s.done = await f.status(projectId, 'done')
  s.otherTodo = await f.status(other.projectId, 'todo')
  v.planned = await f.version(projectId, '1.0.0')
  v.released = await f.version(projectId, '0.9.0', 'released')
  ;[tagUi, tagOther] = (
    await db
      .insert(tag)
      .values([
        { projectId, name: 'ui', color: 'blue' },
        { projectId: other.projectId, name: 'x', color: 'red' },
      ])
      .returning({ id: tag.id })
  ).map((r) => r.id)
})

afterAll(() => f.cleanup())

describe('schema', () => {
  it('has the same task types as the shared rules', () => {
    expect(taskType.enumValues).toEqual([...taskTypes])
  })
})

describe('creation (D-20)', () => {
  it('numbers tasks per project, also when created at the same time', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => addTask(member, input({ title: `Parallel ${i}` }))),
    )
    const numbers = results.map((r) => (r.ok ? r.number : 0)).sort((a, b) => a - b)
    expect(numbers).toEqual([1, 2, 3, 4, 5])
    // The other project has its own sequence.
    expect(await addTask(other, input({ statusId: s.otherTodo }))).toEqual({ ok: true, number: 1 })
  })

  it('writes a created event, and completes a task created in a done column (D-08)', async () => {
    const t = await create(member, { statusId: s.done, assigneeId: member.userId })
    expect(t.completedAt).not.toBeNull()
    expect(t.createdBy).toBe(member.userId)
    expect((await eventsOf(t.id)).map((e) => [e.type, e.credited])).toEqual([
      ['created', null],
      ['completed', member.userId],
    ])
  })

  it('refuses references outside the project, a released version and a non-member', async () => {
    for (const fields of [
      { statusId: s.otherTodo },
      { versionId: v.released },
      { assigneeId: outsiderId },
      { tagIds: [tagOther] },
    ]) {
      expect(await addTask(member, input(fields))).toMatchObject({ ok: false })
    }
  })

  it('saves tags and the version', async () => {
    const t = await create(member, { tagIds: [tagUi], versionId: v.planned })
    expect(t.tagIds).toEqual([tagUi])
    expect(t.versionId).toBe(v.planned)
  })
})

describe('update (D-16, D-07, D-08)', () => {
  it('writes one event per changed field and ignores unchanged ones', async () => {
    const t = await create(member, { title: 'Before' })
    expect(
      await editTask(member, {
        taskId: t.id,
        changes: { title: 'After', type: 'fix', description: 'Text', tagIds: [tagUi] },
      }),
    ).toEqual({ ok: true })
    expect(await editTask(member, { taskId: t.id, changes: { title: 'After' } })).toEqual({
      ok: true,
    })
    const after = await findTask(member, t.number)
    expect(after).toMatchObject({
      title: 'After',
      type: 'fix',
      description: 'Text',
      tagIds: [tagUi],
    })
    expect((await eventsOf(t.id)).map((e) => [e.type, e.payload?.field ?? null])).toEqual([
      ['created', null],
      ['updated', 'title'],
      ['updated', 'type'],
      ['updated', 'description'],
      ['updated', 'tags'],
    ])
  })

  it('completes with the assignee of the moment, and clears completion when reopened', async () => {
    const t = await create(member, { assigneeId: member.userId })
    // Assignee and status change together: the new assignee is credited.
    await editTask(admin, {
      taskId: t.id,
      changes: { assigneeId: admin.userId, statusId: s.done },
    })
    expect((await findTask(admin, t.number))?.completedAt).not.toBeNull()
    await editTask(admin, { taskId: t.id, changes: { statusId: s.doing } })
    expect((await findTask(admin, t.number))?.completedAt).toBeNull()

    const events = await eventsOf(t.id)
    expect(events.map((e) => e.type)).toEqual([
      'created',
      'assigned',
      'status_changed',
      'completed',
      'status_changed',
    ])
    expect(events.find((e) => e.type === 'completed')?.credited).toBe(admin.userId)
  })

  it('refuses a task of another project', async () => {
    const t = await create(member)
    expect(await editTask(other, { taskId: t.id, changes: { title: 'Hijack' } })).toMatchObject({
      ok: false,
    })
  })
})

describe('released version lock (D-45)', () => {
  let locked: Awaited<ReturnType<typeof create>>

  beforeAll(async () => {
    locked = await create(member, { versionId: v.planned })
    // Released after the task was added to it.
    await db.update(task).set({ versionId: v.released }).where(eq(task.id, locked.id))
  })

  it('refuses changes, deletion and sub-tasks, but accepts comments', async () => {
    expect((await findTask(member, locked.number))?.locked).toBe(true)
    expect(await editTask(admin, { taskId: locked.id, changes: { title: 'x' } })).toMatchObject({
      ok: false,
    })
    expect(await softDeleteTask(admin, locked.id)).toMatchObject({ ok: false })
    expect(await addSubtask(member, locked.id, 'Item')).toMatchObject({ ok: false })
    expect(await addComment(member, locked.id, 'Still open')).toMatchObject({ ok: true })
  })

  it('refuses moving a task into a released version', async () => {
    const t = await create(member)
    expect(
      await editTask(member, { taskId: t.id, changes: { versionId: v.released } }),
    ).toMatchObject({ ok: false })
  })
})

describe('list filters (P-06)', () => {
  it('filters by status, type, assignee, version and tag', async () => {
    const a = await create(member, {
      title: 'Filter A',
      type: 'perf',
      statusId: s.doing,
      assigneeId: member.userId,
      versionId: v.planned,
      tagIds: [tagUi],
    })
    const numbers = async (filters: Parameters<typeof findTasks>[1]) =>
      (await findTasks(member, filters)).tasks.map((t) => t.number)

    expect(await numbers({ type: 'perf' })).toEqual([a.number])
    expect(await numbers({ status: s.doing, type: 'perf' })).toEqual([a.number])
    expect(await numbers({ assignee: member.userId, type: 'perf' })).toEqual([a.number])
    expect(await numbers({ assignee: 'none', type: 'perf' })).toEqual([])
    expect(await numbers({ version: 'backlog', type: 'perf' })).toEqual([])
    expect(await numbers({ tag: tagUi, type: 'perf' })).toEqual([a.number])

    const row = (await findTasks(member, { type: 'perf' })).tasks[0]
    expect(row).toMatchObject({ tagIds: [tagUi], subtaskCount: 0, subtaskDone: 0 })
    // Tasks of the other project never show up.
    expect((await findTasks(other, {})).tasks.every((t) => t.title !== 'Filter A')).toBe(true)
  })
})

describe('soft delete and restore (D-22, D-17)', () => {
  it('lets a member delete their own task only, and restore it', async () => {
    const mine = await create(member)
    const theirs = await create(admin)

    expect(await softDeleteTask(member, theirs.id)).toMatchObject({ ok: false })
    expect(await softDeleteTask(member, mine.id)).toEqual({ ok: true, number: mine.number })
    expect(await findTask(member, mine.number)).toBeNull()
    expect((await findTasks(member, {})).tasks.some((t) => t.id === mine.id)).toBe(false)

    expect(await restoreTask(member, mine.id)).toEqual({ ok: true, number: mine.number })
    expect(await findTask(member, mine.number)).not.toBeNull()
  })

  it('lets an admin delete and restore anyone’s task, a member not', async () => {
    const theirs = await create(member)
    expect(await softDeleteTask(admin, theirs.id)).toMatchObject({ ok: true })
    const adminTask = await create(admin)
    await softDeleteTask(admin, adminTask.id)
    expect(await restoreTask(member, adminTask.id)).toMatchObject({ ok: false })
    expect(await restoreTask(admin, theirs.id)).toMatchObject({ ok: true })
  })
})

describe('sub-tasks (D-06, D-52)', () => {
  it('adds, toggles, renames and deletes', async () => {
    const t = await create(member)
    await addSubtask(member, t.id, 'First')
    await addSubtask(member, t.id, 'Second')
    let items = (await findTask(member, t.number))?.subtasks ?? []
    expect(items.map((i) => i.title)).toEqual(['First', 'Second'])

    await editSubtask(member, { taskId: t.id, subtaskId: items[0].id, done: true, title: 'One' })
    await dropSubtask(member, t.id, items[1].id)
    items = (await findTask(member, t.number))?.subtasks ?? []
    expect(items).toEqual([{ id: items[0].id, title: 'One', done: true }])
    expect((await findTasks(member, {})).tasks.find((r) => r.id === t.id)).toMatchObject({
      subtaskCount: 1,
      subtaskDone: 1,
    })
  })

  it(`stops at ${maxSubtasksPerTask} items`, async () => {
    const t = await create(member)
    await db.insert(subtask).values(
      Array.from({ length: maxSubtasksPerTask - 1 }, (_, i) => ({
        taskId: t.id,
        title: `Item ${i}`,
        position: `a${String(i).padStart(3, '0')}`,
      })),
    )
    expect(await addSubtask(member, t.id, 'Last one')).toEqual({ ok: true })
    expect(await addSubtask(member, t.id, 'One too many')).toMatchObject({ ok: false })
  })

  it('refuses a sub-task of a task of another project', async () => {
    const t = await create(member)
    expect(await addSubtask(other, t.id, 'Nope')).toMatchObject({ ok: false })
  })
})

describe('comments (D-17, D-18, D-52)', () => {
  it('adds a comment with a commented event, deleted by its author or an admin', async () => {
    const t = await create(member)
    const first = await addComment(member, t.id, 'Mine')
    const second = await addComment(admin, t.id, 'Admin’s')
    if (!first.ok || !second.ok) throw new Error('comment not added')

    const listed = await findComments(member, t.id)
    expect(listed.map((c) => [c.body, c.mine])).toEqual([
      ['Mine', true],
      ['Admin’s', false],
    ])
    expect((await eventsOf(t.id)).filter((e) => e.type === 'commented')).toHaveLength(2)

    expect(await dropComment(member, second.id)).toMatchObject({ ok: false })
    expect(await dropComment(other, first.id)).toMatchObject({ ok: false })
    expect(await dropComment(member, first.id)).toEqual({ ok: true })
    expect(await dropComment(admin, second.id)).toEqual({ ok: true })
    expect(await findComments(member, t.id)).toEqual([])
  })

  it(`stops at ${maxCommentsPerTask} comments and hides those of a deleted task`, async () => {
    const t = await create(member)
    await db.insert(comment).values(
      Array.from({ length: maxCommentsPerTask }, (_, i) => ({
        taskId: t.id,
        authorId: member.userId,
        body: `#${i}`,
      })),
    )
    expect(await addComment(member, t.id, 'One too many')).toMatchObject({ ok: false })
    const count = await db.$count(
      taskEvent,
      and(eq(taskEvent.taskId, t.id), eq(taskEvent.type, 'commented')),
    )
    expect(count).toBe(0)

    await softDeleteTask(member, t.id)
    expect(await findComments(member, t.id)).toEqual([])
    expect(await addComment(member, t.id, 'Too late')).toMatchObject({ ok: false })
  })
})
