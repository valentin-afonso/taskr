// Hourly purge (P-15 → D-62), run by the Cron Trigger of src/server.ts. One db.batch, three deletions:
// - demo visitors older than 24 h (D-03, BR-201): the trigger on "user" deletes their sandboxes with them
//   (same lifetime as SANDBOX_LIFETIME_MS in features/demo/demo.rules.ts, which only drives the banner);
// - tasks soft-deleted more than 30 days ago (D-22, BR-071): their events stay, task_event.task_id has no
//   foreign key (P-09 → D-62), so the grids do not change;
// - expired invitations (D-10: 7 days).
import { and, eq, lt, sql } from 'drizzle-orm'

import { db } from '#/server/db/client'
import { invitation, task, user } from '#/server/db/schema'

export type PurgeResult = { visitors: number; tasks: number; invitations: number }

export async function purgeExpired(): Promise<PurgeResult> {
  const [visitors, tasks, invitations] = await db.batch([
    db
      .delete(user)
      .where(and(eq(user.isAnonymous, true), lt(user.createdAt, sql`now() - interval '24 hours'`)))
      .returning({ id: user.id }),
    db
      .delete(task)
      .where(lt(task.deletedAt, sql`now() - interval '30 days'`))
      .returning({ id: task.id }),
    db
      .delete(invitation)
      .where(lt(invitation.expiresAt, sql`now()`))
      .returning({ id: invitation.id }),
  ])
  return { visitors: visitors.length, tasks: tasks.length, invitations: invitations.length }
}
