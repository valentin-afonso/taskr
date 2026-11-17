// My tasks on a real database (D-68): which tasks are the viewer's, the columns sent with them and the badge count.

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { addDays, todayIn } from '#/lib/days'
import { createFixtures } from '#/server/db/fixtures'
import { countMyDueTasks, findMyTasks } from './my-tasks'

const f = createFixtures()
const today = todayIn('UTC')

let me: WorkspaceContext
const projects = { web: '', api: '', hidden: '', elsewhere: '' }
const tasks = {
  overdue: '',
  dueToday: '',
  doingToday: '',
  doingNoDate: '',
  later: '',
  done: '',
  deleted: '',
  someoneElse: '',
  hidden: '',
  elsewhere: '',
}

beforeAll(async () => {
  const ws = await f.workspace('my-tasks')
  const meId = await f.user('my-tasks-me')
  const otherId = await f.user('my-tasks-other')
  const meMember = await f.member(ws.id, meId, 'member')
  const otherMember = await f.member(ws.id, otherId, 'admin')
  me = { userId: meId, workspaceId: ws.id, memberId: meMember, role: 'member' }

  projects.web = await f.project(ws.id, 'WEB')
  projects.api = await f.project(ws.id, 'API')
  // A project of the workspace the viewer has no role in: hidden from them (BR-004).
  projects.hidden = await f.project(ws.id, 'HID')
  await f.projectMember(projects.web, meMember, 'member')
  await f.projectMember(projects.api, meMember, 'member')
  await f.projectMember(projects.web, otherMember, 'member')

  const web = {
    todo: await f.status(projects.web, 'todo'),
    doing: await f.status(projects.web, 'in_progress'),
    done: await f.status(projects.web, 'done'),
  }
  const apiTodo = await f.status(projects.api, 'todo')
  const hiddenTodo = await f.status(projects.hidden, 'todo')

  const mine = (dueDate?: string) => ({ assigneeId: meId, dueDate })
  tasks.overdue = await f.task(projects.web, web.todo, mine(addDays(today, -2)))
  tasks.dueToday = await f.task(projects.api, apiTodo, mine(today))
  tasks.doingToday = await f.task(projects.web, web.doing, mine(today))
  tasks.doingNoDate = await f.task(projects.web, web.doing, mine())
  tasks.later = await f.task(projects.api, apiTodo, mine(addDays(today, 30)))
  tasks.done = await f.task(projects.web, web.done, mine(addDays(today, -1)))
  tasks.deleted = await f.task(projects.web, web.todo, {
    ...mine(addDays(today, -1)),
    deletedAt: new Date(),
  })
  tasks.someoneElse = await f.task(projects.web, web.todo, {
    assigneeId: otherId,
    dueDate: today,
  })
  tasks.hidden = await f.task(projects.hidden, hiddenTodo, mine(today))

  // The same person in another workspace.
  const other = await f.workspace('my-tasks-other')
  const otherMe = await f.member(other.id, meId, 'owner')
  projects.elsewhere = await f.project(other.id, 'ELS')
  await f.projectMember(projects.elsewhere, otherMe, 'member')
  tasks.elsewhere = await f.task(
    projects.elsewhere,
    await f.status(projects.elsewhere, 'todo'),
    mine(today),
  )
})

afterAll(() => f.cleanup())

describe('findMyTasks (D-68)', () => {
  it('returns the open tasks assigned to the viewer in the visible projects of the workspace', async () => {
    const result = await findMyTasks(me, 'UTC')
    expect(result.today).toBe(today)
    expect(new Set(result.tasks.map((t) => t.id))).toEqual(
      new Set([tasks.overdue, tasks.dueToday, tasks.doingToday, tasks.doingNoDate, tasks.later]),
    )
    expect(result.hasMore).toBe(false)
    // Soonest due first, no due date last.
    expect(result.tasks[0].id).toBe(tasks.overdue)
    expect(result.tasks.at(-1)?.id).toBe(tasks.doingNoDate)
    const doing = result.tasks.find((t) => t.id === tasks.doingToday)
    expect(doing).toMatchObject({ projectKey: 'WEB', category: 'in_progress', locked: false })
  })

  it('sends the columns of the projects in the list only', async () => {
    const result = await findMyTasks(me, 'UTC')
    expect(new Set(result.statuses.map((s) => s.projectId))).toEqual(
      new Set([projects.web, projects.api]),
    )
    expect(result.statuses.filter((s) => s.projectId === projects.web)).toHaveLength(3)
  })

  it('returns nothing to someone with no task', async () => {
    const result = await findMyTasks({ ...me, userId: crypto.randomUUID() }, 'UTC')
    expect(result.tasks).toEqual([])
    expect(result.statuses).toEqual([])
  })
})

describe('countMyDueTasks (badge)', () => {
  it('counts the open tasks due today or overdue, in progress or not', async () => {
    // overdue, dueToday and doingToday.
    expect(await countMyDueTasks(me, 'UTC')).toBe(3)
  })

  it('uses the viewer calendar', async () => {
    // UTC+14 and UTC-12: "today" there may be a day after or before today in UTC.
    for (const timeZone of ['Pacific/Kiritimati', 'Etc/GMT+12']) {
      const theirToday = todayIn(timeZone)
      const dueDates = [addDays(today, -2), today, today, addDays(today, 30)]
      const expected = dueDates.filter((d) => d <= theirToday).length
      expect(await countMyDueTasks(me, timeZone)).toBe(expected)
    }
  })
})
