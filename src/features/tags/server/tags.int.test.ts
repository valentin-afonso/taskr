// Tags on a real database: CRUD scoped to the project (D-48).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { createFixtures } from '#/server/db/fixtures'

import { addTag, dropTag, editTag, findTags } from './tags'

const f = createFixtures()
let ctx: ProjectContext
let other: ProjectContext

beforeAll(async () => {
  const ws = await f.workspace('tags')
  const userId = await f.user('tags-admin')
  ctx = { userId, projectId: await f.project(ws.id, 'TAG'), role: 'admin' }
  other = { userId, projectId: await f.project(ws.id, 'OTH'), role: 'admin' }
})

afterAll(() => f.cleanup())

describe('tags', () => {
  it('creates, lists (case-insensitive order), renames and deletes', async () => {
    const ui = (await addTag(ctx, { name: 'ui', color: 'blue' })).id
    await addTag(ctx, { name: 'Backend', color: 'green' })
    expect((await findTags(ctx)).map((t) => t.name)).toEqual(['Backend', 'ui'])

    expect(await editTag(ctx, { tagId: ui, name: 'Frontend', color: 'pink' })).toEqual({ ok: true })
    expect(await findTags(ctx)).toContainEqual(
      expect.objectContaining({ id: ui, name: 'Frontend', color: 'pink', taskCount: 0 }),
    )
    expect(await dropTag(ctx, ui)).toEqual({ ok: true })
    expect((await findTags(ctx)).map((t) => t.name)).toEqual(['Backend'])
  })

  it('never touches the tags of another project', async () => {
    const [mine] = await findTags(ctx)
    expect(await editTag(other, { tagId: mine.id, name: 'x', color: 'red' })).toMatchObject({
      ok: false,
    })
    expect(await dropTag(other, mine.id)).toMatchObject({ ok: false })
    expect(await findTags(other)).toEqual([])
  })
})
