// Profile page (F-26) and the viewer's time zone (D-23). Server only.
import { and, eq, exists, isNull, type SQL, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { activityOf, activityWindow, streaksOf } from '#/features/activity/activity.rules'
import { userActivityQuery, userTypesQuery } from '#/features/activity/server/activity'
import {
  fillTypeCounts,
  groupByWorkspace,
  isKnownFilter,
  normalizeFilter,
} from '#/features/profile/profile.rules'
import type { GetProfileInput } from '#/features/profile/profile.schemas'
import { viewerProjectList } from '#/features/projects/server/project-access'
import { fail } from '#/lib/action-result'
import { todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { member, organization, project, user } from '#/server/db/schema'

const viewerMember = alias(member, 'viewer_member')
const targetMember = alias(member, 'target_member')

// Profile, grid filters and grid in one round trip. Null when the profile does not exist or is not visible to the
// viewer: O-15 → D-58, one's own profile, or the profile of someone sharing a workspace with the viewer. The page
// answers 404 in both cases, so it does not reveal which accounts exist.
export async function findProfile(viewerId: string, timeZone: string, input: GetProfileInput) {
  const window = activityWindow(todayIn(timeZone))
  const filter = normalizeFilter(input)
  const scope: SQL | undefined = filter.workspace
    ? and(
        eq(organization.slug, filter.workspace),
        filter.project ? eq(project.key, filter.project) : undefined,
      )
    : undefined

  const sharesWorkspace = exists(
    db
      .select({ one: sql`1` })
      .from(viewerMember)
      .innerJoin(targetMember, eq(targetMember.organizationId, viewerMember.organizationId))
      .where(and(eq(viewerMember.userId, viewerId), eq(targetMember.userId, user.id))),
  )
  // Filters offered: the viewer's projects in the workspaces the profile's owner belongs to.
  const targetInWorkspace = exists(
    db
      .select({ one: sql`1` })
      .from(targetMember)
      .where(
        and(
          eq(targetMember.organizationId, project.workspaceId),
          eq(targetMember.userId, input.userId),
        ),
      ),
  )

  const activityInput = { viewerId, targetId: input.userId, timeZone, window, scope }
  const [people, projects, days, types] = await db.batch([
    db
      .select({
        id: user.id,
        name: user.name,
        timezone: user.timezone,
        sharesWorkspace: sql<boolean>`${sharesWorkspace}`,
      })
      .from(user)
      .where(eq(user.id, input.userId))
      .limit(1),
    viewerProjectList(viewerId, targetInWorkspace),
    userActivityQuery(activityInput),
    userTypesQuery(activityInput),
  ])

  const [target] = people
  const isMe = target?.id === viewerId
  if (!target || (!isMe && !target.sharesWorkspace)) return null

  const workspaces = groupByWorkspace(projects)
  return {
    user: { id: target.id, name: target.name },
    isMe,
    // Only for one's own profile (the time zone setting): someone else's time zone is not shown.
    timeZone: isMe ? target.timezone : null,
    workspaces,
    filter,
    knownFilter: isKnownFilter(workspaces, filter),
    activity: activityOf(window, days),
    // D-71: the cards and the radar under the grid, with the same filter.
    streaks: streaksOf(days, window.end),
    types: fillTypeCounts(types),
  }
}

// D-23: the time zone the grids and stats use. The browser's detection only fills an empty value (`onlyIfUnset`).
// Postgres must know the name too (its tz database can lag behind the browser's): otherwise nothing is saved.
export async function saveTimeZone(userId: string, timeZone: string, onlyIfUnset: boolean) {
  const rows = await db
    .update(user)
    .set({ timezone: timeZone })
    .where(
      and(
        eq(user.id, userId),
        onlyIfUnset ? isNull(user.timezone) : undefined,
        sql`exists (select 1 from pg_timezone_names where name = ${timeZone})`,
      ),
    )
    .returning({ id: user.id })
  if (rows.length === 0 && !onlyIfUnset) return fail('This time zone is not supported.')
  return { ok: true as const, changed: rows.length > 0 }
}
