// Hourly purge (D-62) on the Neon `dev` branch. It deletes every expired row of the branch, as the cron would.
import { count, eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

import { purgeExpired } from '#/server/cron/purge'
import { db } from '#/server/db/client'
import { createFixtures } from '#/server/db/fixtures'
import { invitation, task, taskEvent, user } from '#/server/db/schema'

const f = createFixtures()
const HOUR = 3_600_000
const DAY = 24 * HOUR

afterAll(() => f.cleanup())

async function exists(table: typeof task | typeof invitation, id: string) {
  const [row] = await db.select({ n: count() }).from(table).where(eq(table.id, id))
  return row.n === 1
}

async function anonymous(label: string, ageMs: number) {
  const id = `itest-purge-${f.run}-${label}`
  await db.insert(user).values({
    id,
    name: 'Demo visitor',
    email: `${id}@anonymous.invalid`,
    isAnonymous: true,
    createdAt: new Date(Date.now() - ageMs),
  })
  return id
}

describe('purgeExpired', () => {
  it('deletes demo visitors older than 24 h, keeps the recent ones and real accounts', async () => {
    const old = await anonymous('old', 25 * HOUR)
    const recent = await anonymous('recent', 23 * HOUR)
    const real = await f.user('real')
    await db
      .update(user)
      .set({ createdAt: new Date(Date.now() - 400 * DAY) })
      .where(eq(user.id, real))

    const result = await purgeExpired()
    expect(result.visitors).toBeGreaterThanOrEqual(1)

    const ids = (await db.select({ id: user.id }).from(user)).map((u) => u.id)
    expect(ids).not.toContain(old)
    expect(ids).toContain(recent)
    expect(ids).toContain(real)
    await db.delete(user).where(eq(user.id, recent))
  })

  it('deletes tasks soft-deleted more than 30 days ago and keeps their events (P-09 → D-62)', async () => {
    const owner = await f.user('owner')
    const ws = await f.workspace('purge')
    await f.member(ws.id, owner, 'owner')
    const projectId = await f.project(ws.id, 'PRG')
    const status = await f.status(projectId, 'done')
    const expired = await f.task(projectId, status)
    const kept = await f.task(projectId, status)
    await f.event(projectId, expired, 'completed', { actorId: owner, creditedUserId: owner })
    await db
      .update(task)
      .set({ deletedAt: new Date(Date.now() - 31 * DAY) })
      .where(eq(task.id, expired))
    await db
      .update(task)
      .set({ deletedAt: new Date(Date.now() - 29 * DAY) })
      .where(eq(task.id, kept))

    await purgeExpired()

    expect(await exists(task, expired)).toBe(false)
    expect(await exists(task, kept)).toBe(true)
    // D-22: the grids do not change after a deletion.
    const [events] = await db
      .select({ n: count() })
      .from(taskEvent)
      .where(eq(taskEvent.taskId, expired))
    expect(events.n).toBe(1)
  })

  it('deletes expired invitations only', async () => {
    const inviter = await f.user('inviter')
    const ws = await f.workspace('invitations')
    const values = (id: string, expiresAt: Date) => ({
      id,
      organizationId: ws.id,
      email: `${id}@example.test`,
      role: 'member',
      status: 'pending',
      expiresAt,
      inviterId: inviter,
    })
    const expiredId = `itest-${f.run}-expired`
    const validId = `itest-${f.run}-valid`
    await db
      .insert(invitation)
      .values([
        values(expiredId, new Date(Date.now() - HOUR)),
        values(validId, new Date(Date.now() + DAY)),
      ])

    await purgeExpired()

    expect(await exists(invitation, expiredId)).toBe(false)
    expect(await exists(invitation, validId)).toBe(true)
  })
})
