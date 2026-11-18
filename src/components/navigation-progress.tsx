import { useRouterState } from '@tanstack/react-router'

import { useDelayedLoading } from '#/lib/use-delayed-loading'

// Thin bar at the top of the window while a navigation is slow (2026-11-17): it also covers what the skeletons of
// the pages do not, such as the session check before every page (beforeLoad of /_authed), a filter or a view of the
// tasks, or the refresh after an action (router.invalidate). Hover preloads do not show it.
export function NavigationProgress() {
  const loading = useRouterState({ select: (s) => s.status === 'pending' })
  const shown = useDelayedLoading(loading)
  if (!shown) return null
  return (
    <div
      data-slot="navigation-progress"
      role="progressbar"
      aria-label="Loading the page"
      // Below the status bar of an installed app (top safe area, 0 in a browser tab).
      className="pointer-events-none fixed inset-x-0 top-(--safe-top) z-[60] h-0.5 overflow-hidden bg-muted"
    >
      {/* Reduced motion: no sliding, a still bar across the window. */}
      <div className="h-full w-2/5 animate-navigation-progress bg-foreground motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  )
}
