import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { timeZoneOrUtc } from '#/features/activity/activity.rules'
import { authMiddleware } from '#/features/auth/auth.middleware'
import { getProfileSchema, updateTimeZoneSchema } from '#/features/profile/profile.schemas'
import { findProfile, saveTimeZone } from '#/features/profile/server/profile'

// Profile page /u/$userId (F-26): 404 when it does not exist or is not visible to the viewer (O-15 → D-58).
export const getProfile = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(getProfileSchema)
  .handler(async ({ context, data }) => {
    const { user } = context.session
    const profile = await findProfile(user.id, timeZoneOrUtc(user.timezone), data)
    if (!profile) throw notFound()
    return profile
  })

export type Profile = Awaited<ReturnType<typeof getProfile>>

// The signed-in user's own time zone (D-23).
export const updateMyTimeZone = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateTimeZoneSchema)
  .handler(({ context, data }) =>
    saveTimeZone(context.session.user.id, data.timeZone, data.onlyIfUnset),
  )
