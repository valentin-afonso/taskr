import type { ReactNode } from 'react'

import { SidebarInset, SidebarProvider } from '#/components/ui/sidebar'
import { DemoBanner } from '#/features/demo/components/demo-banner'
import type { ProjectNavItem } from '#/features/projects/project.functions'
import { AppSidebar } from '#/features/workspaces/components/app-sidebar'
import { AppTabBar } from '#/features/workspaces/components/app-tab-bar'
import { AppTopBar } from '#/features/workspaces/components/app-top-bar'
import { useShellLocation } from '#/features/workspaces/components/use-shell-location'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'
import { cn } from '#/lib/utils'

// Layout of the signed-in pages (2026-11-17): the sidebar, then a column with the demo banner (a fixed sidebar would
// cover it above), the page header and the page. Without a workspace (profile pages), the sidebar keeps the switcher,
// search and the account. `sidebarOpen` comes from the cookie, read by the server: the first render is the right one.
// The pages are 72rem wide at most, except the tasks page (list, board, Gantt), which takes the full width with wider
// gutters (2026-11-17); `--page-gutter` lets a view bleed to the edges (the board scrolls under them).
// Mobile (2026-11-18): edge to edge like an installed app. The column starts below the top safe area (notch, status
// bar), which an opaque strip keeps clear while the page scrolls under it; the gutters cover the side safe areas (a
// phone held sideways); below md the tab bar (AppTabBar) replaces the sidebar, and the page ends above it.
export function AppShell({
  sidebarOpen,
  user,
  workspace,
  workspaces,
  projects = [],
  children,
}: {
  sidebarOpen: boolean
  user: {
    id: string
    name: string
    email: string
    isAnonymous: boolean
    createdAt: Date
  }
  workspace?: WorkspaceSummary & { myRole: string }
  workspaces: WorkspaceSummary[]
  projects?: ProjectNavItem[]
  children: ReactNode
}) {
  const wide = useShellLocation().tasksSearch !== undefined
  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <SafeAreaTop />
      <AppSidebar user={user} workspace={workspace} workspaces={workspaces} projects={projects} />
      <SidebarInset className="pt-(--safe-top)">
        {user.isAnonymous && <DemoBanner createdAt={user.createdAt} />}
        <AppTopBar workspace={workspace} projects={projects} />
        <main id="main" tabIndex={-1} data-wide={wide ? '' : undefined} className={shellMainClass}>
          {children}
        </main>
      </SidebarInset>
      <AppTabBar workspace={workspace?.slug} />
    </SidebarProvider>
  )
}

// The page: gutters at least as wide as the side safe areas, and a bottom padding that clears the tab bar and the
// home indicator (all 0 on a desktop). `data-wide` (tasks page): full width, wider gutters.
export const shellMainClass = cn(
  'mx-auto w-full max-w-6xl px-(--page-gutter) pt-8 pb-[calc(--spacing(8)_+_var(--tab-bar-height)_+_var(--safe-bottom))] data-wide:max-w-none',
  '[--page-gutter:max(--spacing(4),var(--safe-left),var(--safe-right))]',
  'sm:data-wide:[--page-gutter:max(--spacing(6),var(--safe-left),var(--safe-right))]',
  'lg:data-wide:[--page-gutter:max(--spacing(8),var(--safe-left),var(--safe-right))]',
)

// The strip under the status bar and the notch (0 high in a browser tab, which keeps its own bar): the page scrolls
// under it instead of under the clock. Decorative.
export function SafeAreaTop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-30 h-(--safe-top) bg-background/90 backdrop-blur-md"
    />
  )
}
