// Changelog on a real database: which tasks appear (BR-121, D-13), private vs public (D-15, D-56).
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import type { TaskType } from '#/features/tasks/task.rules'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task, version } from '#/server/db/schema'

import { findChangelog, findPublicChangelog, saveChangelogVisibility } from './changelog'

const f = createFixtures()
let ctx: ProjectContext
let slug = ''
const s = { todo: '', done: '' }
const v = { old: '', latest: '', planned: '' }
const n: Record<string, number> = {}

async function addTask(
  label: string,
  statusId: string,
  versionId: string | null,
  type: TaskType = 'feat',
) {
  const id = await f.task(ctx.projectId, statusId, versionId ? { versionId } : {})
  const [row] = await db
    .update(task)
    .set({ type, title: label })
    .where(eq(task.id, id))
    .returning({ number: task.number })
  n[label] = row.number
  return id
}

const titles = (entry: { sections: { title: string; tasks: { title: string }[] }[] }) =>
  entry.sections.map((section) => [section.title, section.tasks.map((t) => t.title)])

beforeAll(async () => {
  const ws = await f.workspace('changelog')
  slug = ws.slug
  const userId = await f.user('changelog-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'CHG'), role: 'admin' }
  s.todo = await f.status(ctx.projectId, 'todo')
  s.done = await f.status(ctx.projectId, 'done')
  v.old = await f.version(ctx.projectId, '1.9.0', 'released')
  v.latest = await f.version(ctx.projectId, '1.10.0', 'released')
  v.planned = await f.version(ctx.projectId, '2.0.0')
  await db.update(version).set({ notes: 'Big release' }).where(eq(version.id, v.latest))

  await addTask('new feature', s.done, v.latest, 'feat')
  await addTask('a fix', s.done, v.latest, 'fix')
  await addTask('faster', s.done, v.latest, 'perf')
  await addTask('chore hidden', s.done, v.latest, 'chore')
  await addTask('test hidden', s.done, v.latest, 'test')
  await addTask('not done', s.todo, v.latest, 'feat')
  const deleted = await addTask('deleted', s.done, v.latest, 'feat')
  await db.update(task).set({ deletedAt: new Date() }).where(eq(task.id, deleted))
  await addTask('backlog done', s.done, null, 'feat')
  await addTask('old fix', s.done, v.old, 'fix')
  await addTask('upcoming feature', s.done, v.planned, 'feat')
})

afterAll(() => f.cleanup())

describe('private changelog (F-19)', () => {
  it('lists released versions by semver, then upcoming, with done visible tasks only', async () => {
    const changelog = await findChangelog(ctx)
    expect(changelog.project).toMatchObject({ key: 'CHG', changelogPublic: false })
    expect(changelog.released.map((e) => e.version.name)).toEqual(['1.10.0', '1.9.0'])

    const [latest, old] = changelog.released
    expect(latest.version.notes).toBe('Big release')
    expect(titles(latest)).toEqual([
      ['Features', ['new feature']],
      ['Bug fixes', ['a fix']],
      ['Performance', ['faster']],
    ])
    expect(titles(old)).toEqual([['Bug fixes', ['old fix']]])

    expect(changelog.upcoming.map((e) => e.version.name)).toEqual(['2.0.0'])
    expect(titles(changelog.upcoming[0])).toEqual([['Features', ['upcoming feature']]])
  })
})

describe('public changelog (F-20, D-15)', () => {
  it('answers null while the switch is off (the page answers 404)', async () => {
    expect(await findPublicChangelog(slug, 'CHG')).toBeNull()
  })

  it('shows released versions only once public', async () => {
    await saveChangelogVisibility(ctx, true)
    const changelog = await findPublicChangelog(slug, 'CHG')
    expect(changelog?.project).toEqual({
      key: 'CHG',
      name: 'itest CHG',
      workspaceName: 'itest changelog',
    })
    expect(changelog?.released.map((e) => e.version.name)).toEqual(['1.10.0', '1.9.0'])
    expect(changelog && 'upcoming' in changelog).toBe(false)
    expect(changelog?.released[0].sections.flatMap((s) => s.tasks.map((t) => t.number))).toEqual([
      n['new feature'],
      n['a fix'],
      n.faster,
    ])
  })

  it('answers null for an unknown workspace or project, and after switching off', async () => {
    expect(await findPublicChangelog('itest-unknown-workspace', 'CHG')).toBeNull()
    expect(await findPublicChangelog(slug, 'NOPE')).toBeNull()
    await saveChangelogVisibility(ctx, false)
    expect(await findPublicChangelog(slug, 'CHG')).toBeNull()
  })
})
