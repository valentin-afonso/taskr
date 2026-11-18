import { Link, useNavigate } from '@tanstack/react-router'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '#/components/ui/breadcrumb'
import { Separator } from '#/components/ui/separator'
import { SidebarTrigger } from '#/components/ui/sidebar'
import type { ProjectNavItem } from '#/features/projects/project.functions'
import { searchForView, TaskViewSwitch } from '#/features/tasks/components/task-view-switch'
import {
  type ShellLocation,
  useShellLocation,
} from '#/features/workspaces/components/use-shell-location'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'

// Page header (2026-11-17): sidebar toggle, breadcrumb (workspace / project / version) and, on the tasks page, the
// view switch. Not sticky on a desktop: the changelog keeps a sticky column at the top of the page.
// Phones (2026-11-18): the navigation bar of an app. Sticky below the status bar, translucent, on one line; no sidebar
// toggle (the "Menu" tab of the tab bar opens the menu).
export const topBarClass =
  'z-20 flex min-h-12 items-center gap-x-2 gap-y-1 border-b bg-background/90 px-[max(--spacing(3),var(--safe-left),var(--safe-right))] py-2 backdrop-blur-md max-md:sticky max-md:top-(--safe-top) md:flex-wrap'

export function AppTopBar({
  workspace,
  projects,
}: {
  workspace?: WorkspaceSummary
  projects: ProjectNavItem[]
}) {
  const here = useShellLocation()
  const navigate = useNavigate()
  const { projectKey, tasksSearch } = here

  return (
    <header className={topBarClass}>
      <SidebarTrigger className="max-md:hidden" />
      <Separator
        orientation="vertical"
        className="mr-1 data-[orientation=vertical]:h-4 max-md:hidden"
      />
      <AppBreadcrumb workspace={workspace} projects={projects} here={here} />
      {workspace && projectKey && tasksSearch ? (
        <TaskViewSwitch
          className="ml-auto shrink-0"
          view={tasksSearch.view ?? 'list'}
          onChange={(view) =>
            navigate({
              to: '/w/$workspace/p/$project/tasks',
              params: { workspace: workspace.slug, project: projectKey },
              search: searchForView(tasksSearch, view),
            })
          }
        />
      ) : null}
    </header>
  )
}

// Each level links to its page, except the page itself. The version appears when the tasks are filtered by one.
function AppBreadcrumb({
  workspace,
  projects,
  here,
}: {
  workspace?: WorkspaceSummary
  projects: ProjectNavItem[]
  here: ShellLocation
}) {
  if (!workspace || here.onProfile) {
    return (
      <Breadcrumb className="min-w-0">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>Profile</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }

  const project = here.projectKey
    ? (projects.find((p) => p.key === here.projectKey) ?? {
        key: here.projectKey,
        name: here.projectKey,
        versions: [],
      })
    : undefined
  const versionId = here.tasksSearch?.version
  const versionName =
    versionId === 'backlog' ? 'Backlog' : project?.versions.find((v) => v.id === versionId)?.name
  const params = { workspace: workspace.slug }
  // On a phone the workspace level gives way to the deeper ones (the menu shows the workspace), so that the header
  // stays on one line.
  const deeper = here.onMyTasks || project !== undefined
  const mobileHidden = deeper ? 'max-md:hidden' : undefined

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="max-md:flex-nowrap">
        <BreadcrumbItem className={mobileHidden}>
          {here.onWorkspaceHome ? (
            <BreadcrumbPage>{workspace.name}</BreadcrumbPage>
          ) : (
            <BreadcrumbLink asChild>
              <Link to="/w/$workspace" params={params}>
                {workspace.name}
              </Link>
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {here.onMyTasks ? (
          <>
            <BreadcrumbSeparator className={mobileHidden} />
            <BreadcrumbItem>
              <BreadcrumbPage>My tasks</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : null}
        {project ? (
          <>
            <BreadcrumbSeparator className={mobileHidden} />
            <BreadcrumbItem>
              {here.onProjectOverview ? (
                <BreadcrumbPage>{project.name}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to="/w/$workspace/p/$project" params={{ ...params, project: project.key }}>
                    {project.name}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </>
        ) : null}
        {versionName ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className={versionId === 'backlog' ? undefined : 'font-mono'}>
                {versionName}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
