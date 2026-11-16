import type { ReactNode } from 'react'

import { SidebarInset, SidebarProvider } from '#/components/ui/sidebar'
import { DemoBanner } from '#/features/demo/components/demo-banner'
import type { ProjectNavItem } from '#/features/projects/project.functions'
import { AppSidebar } from '#/features/workspaces/components/app-sidebar'
import { AppTopBar } from '#/features/workspaces/components/app-top-bar'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'

// Layout of the signed-in pages (2026-11-17): the sidebar, then a column with the demo banner (a fixed sidebar would
// cover it above), the page header and the page. Without a workspace (profile pages), the sidebar keeps the switcher,
// search and the account. `sidebarOpen` comes from the cookie, read by the server: the first render is the right one.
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
  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <AppSidebar user={user} workspace={workspace} workspaces={workspaces} projects={projects} />
      <SidebarInset>
        {user.isAnonymous && <DemoBanner createdAt={user.createdAt} />}
        <AppTopBar workspace={workspace} projects={projects} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
