// Versions on a real database: uniqueness, numeric order (D-14), planned-only changes (D-14, D-44).
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { task } from '#/server/db/schema'

import { addVersion, dropVersion, editVersion, findVersions } from './versions'

const f = createFixtures()
let ctx: ProjectContext
let other: ProjectContext
let todo = ''

beforeAll(async () => {
  const ws = await f.workspace('versions')
  const userId = await f.user('versions-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'VER'), role: 'admin' }
  other = { userId, projectId: await f.project(ws.id, 'OTH'), role: 'admin' }
  todo = await f.status(ctx.projectId)
})

afterAll(() => f.cleanup())

describe('versions', () => {
  it('lists versions by semver, numerically (D-14)', async () => {
    for (const [major, minor, patch] of [
      [1, 9, 0],
      [1, 10, 0],
      [0, 2, 1],
    ]) {
      expect(await addVersion(ctx, { major, minor, patch })).toMatchObject({ ok: true })
    }
    expect((await findVersions(ctx)).map((v) => v.name)).toEqual(['1.10.0', '1.9.0', '0.2.1'])
  })

  it('refuses a duplicate in the project, accepts it in another project', async () => {
    expect(await addVersion(ctx, { major: 1, minor: 9, patch: 0 })).toMatchObject({ ok: false })
    expect(await addVersion(other, { major: 1, minor: 9, patch: 0 })).toMatchObject({ ok: true })
  })

  it('renames a planned version, not a released one', async () => {
    const planned = (await findVersions(ctx)).find((v) => v.name === '0.2.1')
    expect(await editVersion(ctx, planned?.id ?? '', { major: 0, minor: 3, patch: 0 })).toEqual({
      ok: true,
    })
    expect(
      await editVersion(ctx, planned?.id ?? '', { major: 1, minor: 10, patch: 0 }),
    ).toMatchObject({ ok: false })

    const released = await f.version(ctx.projectId, '0.1.0', 'released')
    expect(await editVersion(ctx, released, { major: 0, minor: 1, patch: 1 })).toMatchObject({
      ok: false,
    })
  })

  it('deletes a planned version and sends its tasks to the backlog (D-44)', async () => {
    const planned = (await findVersions(ctx)).find((v) => v.name === '1.9.0')
    const taskId = await f.task(ctx.projectId, todo, { versionId: planned?.id })
    expect((await findVersions(ctx)).find((v) => v.id === planned?.id)?.taskCount).toBe(1)

    expect(await dropVersion(ctx, planned?.id ?? '')).toEqual({ ok: true })
    const [row] = await db
      .select({ versionId: task.versionId })
      .from(task)
      .where(eq(task.id, taskId))
    expect(row.versionId).toBeNull()
  })

  it('refuses to delete a released version, or one of another project', async () => {
    const released = (await findVersions(ctx)).find((v) => v.status === 'released')
    expect(await dropVersion(ctx, released?.id ?? '')).toMatchObject({ ok: false })
    const mine = (await findVersions(ctx)).find((v) => v.status === 'planned')
    expect(await dropVersion(other, mine?.id ?? '')).toMatchObject({ ok: false })
  })
})
