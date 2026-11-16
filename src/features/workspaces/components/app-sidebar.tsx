import { Link, useRouter } from '@tanstack/react-router'
import { LayoutGridIcon, SearchIcon, SettingsIcon } from 'lucide-react'
import { useEffect } from 'react'

import { Kbd } from '#/components/kbd'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '#/components/ui/sidebar'
import { openCommandPalette } from '#/features/command/components/command-store'
import { ProjectNav } from '#/features/projects/components/project-nav'
import type { ProjectNavItem } from '#/features/projects/project.functions'
import { useShellLocation } from '#/features/workspaces/components/use-shell-location'
import { UserMenu } from '#/features/workspaces/components/user-menu'
import {
  type WorkspaceSummary,
  WorkspaceSwitcher,
} from '#/features/workspaces/components/workspace-switcher'

// App navigation (2026-11-17), replacing the header links: workspace switcher, search and the workspace pages, the
// projects and their versions, then the account. Collapses to a 48 px icon rail (⌘B / Ctrl+B); a sheet on phones.
export function AppSidebar({
  user,
  workspace,
  workspaces,
  projects,
}: {
  user: { id: string; name: string; email: string; isAnonymous: boolean }
  workspace?: WorkspaceSummary & { myRole: string }
  workspaces: WorkspaceSummary[]
  projects: ProjectNavItem[]
}) {
  const router = useRouter()
  const { setOpenMobile } = useSidebar()
  const here = useShellLocation()

  // On phones, following a link closes the sheet.
  useEffect(
    () => router.subscribe('onBeforeNavigate', () => setOpenMobile(false)),
    [router, setOpenMobile],
  )

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          current={workspace}
          workspaces={workspaces}
          canCreate={!user.isAnonymous}
        />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main" className="flex flex-col">
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Search"
                  aria-keyshortcuts="Control+K Meta+K /"
                  onClick={() => {
                    setOpenMobile(false)
                    openCommandPalette()
                  }}
                >
                  <SearchIcon aria-hidden />
                  <span>Search</span>
                  <Kbd
                    keys={['Mod', 'K']}
                    className="ml-auto group-data-[collapsible=icon]:hidden"
                  />
                </SidebarMenuButton>
              </SidebarMenuItem>
              {workspace ? (
                <>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip="Projects" isActive={here.onWorkspaceHome}>
                      <Link
                        to="/w/$workspace"
                        params={{ workspace: workspace.slug }}
                        activeOptions={{ exact: true }}
                      >
                        <LayoutGridIcon aria-hidden />
                        <span>Projects</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      tooltip="Settings"
                      isActive={here.onWorkspaceSettings}
                    >
                      <Link to="/w/$workspace/settings" params={{ workspace: workspace.slug }}>
                        <SettingsIcon aria-hidden />
                        <span>Settings</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </>
              ) : null}
            </SidebarMenu>
          </SidebarGroup>
          {workspace ? (
            <ProjectNav
              workspace={workspace.slug}
              projects={projects}
              activeKey={here.projectKey}
              tasksSearch={here.tasksSearch}
            />
          ) : null}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
