// Projects and project members on a real database: D-37 / D-50 rights, default columns (D-05), key unique per
// workspace (D-20), visibility (BR-003 / BR-004), latest release (O-11 / D-50), project members (D-41).
import { asc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { ForbiddenError } from '#/features/projects/project.rules'
import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { project, projectMember, taskStatus } from '#/server/db/schema'

import type { ProjectAccess } from './project-access'
import { dropProjectMember, findProjectMembers, saveProjectMember } from './project-members'
import {
  addProject,
  dropProject,
  findProjectDetails,
  findProjectList,
  findProjectNav,
  findProjects,
} from './projects'

const f = createFixtures()
let workspaceId = ''
let otherWorkspaceId = ''
const users: Record<string, string> = {}
const members: Record<string, string> = {}

const ws = (label: string, role: string): WorkspaceContext => ({
  userId: users[label],
  workspaceId,
  memberId: members[label],
  role,
})

async function projectIdOf(key: string, inWorkspace = workspaceId) {
  const rows = await db
    .select({ id: project.id, workspaceId: project.workspaceId })
    .from(project)
    .where(eq(project.key, key))
  const row = rows.find((r) => r.workspaceId === inWorkspace)
  if (!row) throw new Error(`no project ${key}`)
  return row.id
}

function access(label: string, projectId: string, workspaceRole: string): ProjectAccess {
  return {
    userId: users[label],
    projectId,
    role: 'admin',
    workspaceId,
    memberId: members[label],
    workspaceRole,
    key: 'X',
    name: 'X',
  }
}

beforeAll(async () => {
  workspaceId = (await f.workspace('projects')).id
  otherWorkspaceId = (await f.workspace('projects-other')).id
  for (const [label, role] of [
    ['owner', 'owner'],
    ['admin', 'admin'],
    ['member', 'member'],
  ] as const) {
    users[label] = await f.user(label)
    members[label] = await f.member(workspaceId, users[label], role)
  }
  users.outsider = await f.user('outsider')
  members.outsider = await f.member(otherWorkspaceId, users.outsider, 'member')
})

afterAll(() => f.cleanup())

describe('addProject', () => {
  it('creates the project with the default columns, in order (D-05)', async () => {
    const result = await addProject(ws('admin', 'admin'), {
      key: 'WEB',
      name: 'Website',
      description: 'Marketing site',
    })
    expect(result).toEqual({ ok: true, key: 'WEB' })

    const id = await projectIdOf('WEB')
    const columns = await db
      .select({ name: taskStatus.name, category: taskStatus.category })
      .from(taskStatus)
      .where(eq(taskStatus.projectId, id))
      .orderBy(asc(taskStatus.position))
    expect(columns).toEqual([
      { name: 'Backlog', category: 'todo' },
      { name: 'Todo', category: 'todo' },
      { name: 'In progress', category: 'in_progress' },
      { name: 'Review', category: 'in_progress' },
      { name: 'Done', category: 'done' },
    ])
  })

  it('refuses a key already used in the workspace, without leaving columns behind (D-20)', async () => {
    const before = await db.$count(taskStatus)
    const result = await addProject(ws('owner', 'owner'), {
      key: 'WEB',
      name: 'Web 2',
      description: '',
    })
    expect(result).toMatchObject({ ok: false })
    expect(await db.$count(taskStatus)).toBe(before)
  })

  it('accepts the same key in another workspace', async () => {
    const other = { ...ws('outsider', 'owner'), workspaceId: otherWorkspaceId }
    expect(await addProject(other, { key: 'WEB', name: 'Web', description: '' })).toMatchObject({
      ok: true,
    })
  })

  it('is refused to a workspace member (D-37)', async () => {
    await expect(
      addProject(ws('member', 'member'), { key: 'NOPE', name: 'Nope', description: '' }),
    ).rejects.toThrow(ForbiddenError)
  })
})

describe('findProjects (BR-003, BR-004)', () => {
  beforeAll(async () => {
    await addProject(ws('owner', 'owner'), { key: 'API', name: 'Api', description: '' })
    await f.projectMember(await projectIdOf('API'), members.member, 'member')
  })

  it('shows every project to workspace owners and admins', async () => {
    const keys = (await findProjects(ws('admin', 'admin'))).map((p) => p.key)
    expect(keys).toEqual(['API', 'WEB'])
  })

  it('shows a workspace member only the projects they belong to', async () => {
    const keys = (await findProjects(ws('member', 'member'))).map((p) => p.key)
    expect(keys).toEqual(['API'])
  })

  it('gives each listed project its 12-week activity trend (2026-11-17)', async () => {
    const list = await findProjectList(ws('member', 'member'), 'Europe/Paris')
    expect(list.map((p) => p.key)).toEqual(['API'])
    expect(list[0].activity).toEqual(Array(12).fill(0))
  })
})

describe('latest release (O-11 / D-50)', () => {
  it('is the highest released version, compared numerically', async () => {
    const id = await projectIdOf('API')
    expect(
      (await findProjectDetails({ userId: users.owner, projectId: id, role: 'admin' }))
        .latestRelease,
    ).toBeNull()

    await f.version(id, '1.9.0', 'released')
    await f.version(id, '1.10.0', 'released')
    await f.version(id, '2.0.0', 'planned')
    const details = await findProjectDetails({ userId: users.owner, projectId: id, role: 'admin' })
    expect(details.latestRelease).toBe('1.10.0')

    const listed = (await findProjects(ws('owner', 'owner'))).find((p) => p.key === 'API')
    expect(listed?.latestRelease).toBe('1.10.0')
  })
})

describe('findProjectNav (sidebar, 2026-11-17)', () => {
  it('lists the visible projects with their versions, highest first', async () => {
    const nav = await findProjectNav(ws('owner', 'owner'))
    expect(nav.map((p) => p.key)).toEqual(['API', 'WEB'])
    const api = nav[0]
    expect(api.versions.map((v) => [v.name, v.status])).toEqual([
      ['2.0.0', 'planned'],
      ['1.10.0', 'released'],
      ['1.9.0', 'released'],
    ])
    expect(nav[1].versions).toEqual([])
  })

  it('shows a workspace member only their projects and those projects versions (BR-004)', async () => {
    const nav = await findProjectNav(ws('member', 'member'))
    expect(nav.map((p) => p.key)).toEqual(['API'])
    expect(nav[0].versions).toHaveLength(3)
  })

  it('shows nothing of another workspace', async () => {
    const nav = await findProjectNav({
      userId: users.outsider,
      workspaceId: otherWorkspaceId,
      memberId: members.outsider,
      role: 'member',
    })
    expect(nav.map((p) => p.key)).not.toContain('API')
  })
})

describe('project members (D-41)', () => {
  it('lists every workspace member with their effective role', async () => {
    const id = await projectIdOf('API')
    const rows = await findProjectMembers(access('owner', id, 'owner'))
    const byMember = Object.fromEntries(rows.map((r) => [r.memberId, r]))
    expect(byMember[members.owner]).toMatchObject({ role: 'admin', inherited: true })
    expect(byMember[members.member]).toMatchObject({ role: 'member', inherited: false })
    expect(byMember[members.outsider]).toBeUndefined()
  })

  it('adds, promotes and removes a workspace member', async () => {
    const id = await projectIdOf('WEB')
    const ctx = access('owner', id, 'owner')
    const roleOf = async () => {
      const [row] = await db
        .select({ role: projectMember.role })
        .from(projectMember)
        .where(eq(projectMember.projectId, id))
      return row?.role ?? null
    }

    expect(await saveProjectMember(ctx, { memberId: members.member, role: 'member' })).toEqual({
      ok: true,
    })
    expect(await roleOf()).toBe('member')
    await saveProjectMember(ctx, { memberId: members.member, role: 'admin' })
    expect(await roleOf()).toBe('admin')
    await dropProjectMember(ctx, members.member)
    expect(await roleOf()).toBeNull()
  })

  it('refuses a member of another workspace, and workspace admins (already admins)', async () => {
    const ctx = access('owner', await projectIdOf('WEB'), 'owner')
    expect(
      await saveProjectMember(ctx, { memberId: members.outsider, role: 'member' }),
    ).toMatchObject({ ok: false })
    expect(await saveProjectMember(ctx, { memberId: members.admin, role: 'admin' })).toMatchObject({
      ok: false,
    })
  })
})

describe('dropProject (D-50)', () => {
  it('is refused to a project admin who is a simple workspace member', async () => {
    const id = await projectIdOf('API')
    await expect(dropProject(access('member', id, 'member'))).rejects.toThrow(ForbiddenError)
  })

  it('deletes the project and its content for a workspace admin', async () => {
    const id = await projectIdOf('API')
    await dropProject(access('admin', id, 'admin'))
    expect(await db.$count(project, eq(project.id, id))).toBe(0)
    expect(await db.$count(taskStatus, eq(taskStatus.projectId, id))).toBe(0)
  })
})
