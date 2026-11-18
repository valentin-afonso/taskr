import { useQuery } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { LayoutGridIcon, ListTodoIcon, SearchIcon, SettingsIcon } from 'lucide-react'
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
import { myDueCountQuery } from '#/features/tasks/task.queries'
import { useShellLocation } from '#/features/workspaces/components/use-shell-location'
import { UserMenu } from '#/features/workspaces/components/user-menu'
import {
  type WorkspaceSummary,
  WorkspaceSwitcher,
} from '#/features/workspaces/components/workspace-switcher'

// App navigation (2026-11-17), replacing the header links: workspace switcher, search and the workspace pages, the
// projects and their versions, then the account. Collapses to a 48 px icon rail (⌘B / Ctrl+B); on phones, a
// full-width menu opened by the "Menu" tab of the tab bar (2026-11-18).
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
                    className="ml-auto group-data-[collapsible=icon]:hidden in-data-[mobile=true]:hidden"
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
                  <MyTasksItem workspace={workspace.slug} active={here.onMyTasks} />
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

// "My tasks" (D-68), with the number of open tasks due today or overdue: a count after the label, a dot on the icon
// in the rail. The count is a query, refetched after every mutation (src/router.tsx).
function MyTasksItem({ workspace, active }: { workspace: string; active: boolean }) {
  const { data: due = 0 } = useQuery(myDueCountQuery(workspace))
  const dueLabel = `${due} due today or overdue`
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        tooltip={due > 0 ? `My tasks · ${dueLabel}` : 'My tasks'}
        isActive={active}
        className="relative"
      >
        <Link to="/w/$workspace/my-tasks" params={{ workspace }} aria-keyshortcuts="G M">
          <ListTodoIcon aria-hidden />
          <span>My tasks</span>
          {due > 0 ? (
            <>
              <span className="ml-auto rounded-full bg-foreground px-1.5 text-xs leading-5 font-medium text-background tabular-nums group-data-[collapsible=icon]:hidden">
                {due}
                <span className="sr-only">
                  {' '}
                  {due === 1 ? 'task' : 'tasks'} due today or overdue
                </span>
              </span>
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 hidden size-1.5 rounded-full bg-foreground group-data-[collapsible=icon]:block"
              />
            </>
          ) : null}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
