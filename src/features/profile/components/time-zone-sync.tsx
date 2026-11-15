import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'

import { updateMyTimeZone } from '#/features/profile/profile.functions'

// D-23: on the first signed-in visit, saves the browser's time zone (only if none is saved yet: a time zone chosen
// on the profile page is never overridden), then reloads the route data so the grids use it. Renders nothing.
export function TimeZoneSync({ timeZone }: { timeZone: string | null }) {
  const router = useRouter()

  useEffect(() => {
    if (timeZone) return
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!detected) return
    updateMyTimeZone({ data: { timeZone: detected, onlyIfUnset: true } })
      .then((result) => {
        if (result.ok && result.changed) return router.invalidate()
      })
      // Unknown to the server (rare): the grids stay in UTC, the profile page lets the user pick one.
      .catch(() => {})
  }, [timeZone, router])

  return null
}
