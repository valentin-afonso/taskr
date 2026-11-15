// Profile page on a real database: visibility (O-15 → D-58), grid filters (BR-163), time zone (D-23).
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { user } from '#/server/db/schema'

import { findProfile, saveTimeZone } from './profile'

const f = createFixtures()
const people = { me: '', teammate: '', stranger: '' }
const slugs = { shared: '', mine: '' }

beforeAll(async () => {
  people.me = await f.user('profile-me')
  people.teammate = await f.user('profile-teammate')
  people.stranger = await f.user('profile-stranger')

  const shared = await f.workspace('profile-shared')
  const mine = await f.workspace('profile-mine')
  const theirs = await f.workspace('profile-theirs')
  slugs.shared = shared.slug
  slugs.mine = mine.slug

  await f.member(shared.id, people.me, 'admin')
  await f.member(shared.id, people.teammate, 'member')
  await f.member(mine.id, people.me, 'owner')
  await f.member(theirs.id, people.stranger, 'owner')
  await f.project(shared.id, 'SHA')
  await f.project(shared.id, 'SHB')
  await f.project(mine.id, 'MIN')
  await f.project(theirs.id, 'THE')
})

afterAll(() => f.cleanup())

describe('profile visibility (O-15)', () => {
  it('shows one own profile, with every workspace as a filter', async () => {
    const profile = await findProfile(people.me, 'UTC', { userId: people.me })
    expect(profile).toMatchObject({ isMe: true, user: { id: people.me } })
    // By workspace name ("itest profile-mine" < "itest profile-shared"), then project name.
    expect(profile?.workspaces.map((w) => [w.slug, w.projects.map((p) => p.key)])).toEqual([
      [slugs.mine, ['MIN']],
      [slugs.shared, ['SHA', 'SHB']],
    ])
  })

  it('shows a teammate, with the shared workspaces only, without their time zone', async () => {
    await db.update(user).set({ timezone: 'Asia/Tokyo' }).where(eq(user.id, people.teammate))
    const profile = await findProfile(people.me, 'UTC', { userId: people.teammate })
    expect(profile).toMatchObject({ isMe: false, timeZone: null })
    expect(profile?.workspaces.map((w) => w.slug)).toEqual([slugs.shared])
  })

  it('hides strangers and unknown accounts', async () => {
    expect(await findProfile(people.me, 'UTC', { userId: people.stranger })).toBeNull()
    expect(await findProfile(people.me, 'UTC', { userId: 'no-such-user' })).toBeNull()
  })

  it('flags a filter the viewer cannot pick', async () => {
    const known = await findProfile(people.me, 'UTC', {
      userId: people.teammate,
      workspace: slugs.shared,
      project: 'SHB',
    })
    expect(known).toMatchObject({ knownFilter: true, filter: { workspace: slugs.shared } })
    const unknown = await findProfile(people.me, 'UTC', {
      userId: people.teammate,
      workspace: slugs.mine,
    })
    expect(unknown?.knownFilter).toBe(false)
    // A project without its workspace is ignored.
    const ignored = await findProfile(people.me, 'UTC', { userId: people.me, project: 'MIN' })
    expect(ignored).toMatchObject({ filter: {}, knownFilter: true })
  })
})

describe('time zone (D-23)', () => {
  const stored = async (id: string) =>
    (await db.select({ tz: user.timezone }).from(user).where(eq(user.id, id)))[0].tz

  it('fills an empty time zone from the browser, without overriding a chosen one', async () => {
    expect(await saveTimeZone(people.me, 'Europe/Paris', true)).toEqual({ ok: true, changed: true })
    expect(await saveTimeZone(people.me, 'America/New_York', true)).toEqual({
      ok: true,
      changed: false,
    })
    expect(await stored(people.me)).toBe('Europe/Paris')
  })

  it('changes it by hand, and refuses a name Postgres does not know', async () => {
    expect(await saveTimeZone(people.me, 'America/New_York', false)).toMatchObject({ ok: true })
    expect(await saveTimeZone(people.me, 'Mars/Olympus', false)).toMatchObject({ ok: false })
    expect(await stored(people.me)).toBe('America/New_York')
  })
})
