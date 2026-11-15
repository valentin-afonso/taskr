// Rights tests on a real database (D-25, D-32): effective role per workspace / project role, 404 cases.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createFixtures } from '#/server/db/fixtures'

import { resolveProjectAccess } from './project-access'

const f = createFixtures()
const users: Record<string, string> = {}
let slugA = ''
let slugB = ''
let projectA = ''
let projectB = ''

beforeAll(async () => {
  const a = await f.workspace('a')
  const b = await f.workspace('b')
  slugA = a.slug
  slugB = b.slug
  projectA = await f.project(a.id, 'TSK')
  // Same key in another workspace: keys are only unique per workspace (D-20).
  projectB = await f.project(b.id, 'TSK')

  for (const label of ['owner', 'wsAdmin', 'pmAdmin', 'pmMember', 'wsMember', 'outsider']) {
    users[label] = await f.user(label)
  }
  await f.member(a.id, users.owner, 'owner')
  await f.member(a.id, users.wsAdmin, 'admin')
  await f.projectMember(projectA, await f.member(a.id, users.pmAdmin, 'member'), 'admin')
  await f.projectMember(projectA, await f.member(a.id, users.pmMember, 'member'), 'member')
  await f.member(a.id, users.wsMember, 'member')
  // The outsider is a project member in workspace B only.
  await f.projectMember(projectB, await f.member(b.id, users.outsider, 'member'), 'member')
})

afterAll(() => f.cleanup())

const access = (userLabel: string, workspaceSlug: string, projectKey = 'TSK') =>
  resolveProjectAccess({ userId: users[userLabel], workspaceSlug, projectKey })

describe('resolveProjectAccess', () => {
  it.each([
    ['owner', 'admin'],
    ['wsAdmin', 'admin'],
    ['pmAdmin', 'admin'],
    ['pmMember', 'member'],
  ])('workspace A: %s → %s', async (label, role) => {
    const result = await access(label, slugA)
    expect(result).toMatchObject({ projectId: projectA, role, userId: users[label] })
  })

  it('workspace member without a project role → no access (BR-004)', async () => {
    expect(await access('wsMember', slugA)).toBeNull()
  })

  it('member of another workspace → no access', async () => {
    expect(await access('outsider', slugA)).toBeNull()
  })

  it('resolves the project of the workspace in the URL, not another one with the same key', async () => {
    expect(await access('outsider', slugB)).toMatchObject({ projectId: projectB, role: 'member' })
    expect(await access('owner', slugB)).toBeNull()
  })

  it('unknown project or workspace → null (404, same answer as no access)', async () => {
    expect(await access('owner', slugA, 'NOPE')).toBeNull()
    expect(await access('owner', `${slugA}-missing`)).toBeNull()
  })
})
