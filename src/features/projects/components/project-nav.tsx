import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '#/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '#/components/ui/sidebar'
import type { ProjectNavItem } from '#/features/projects/project.functions'
import type { TaskSearch } from '#/features/tasks/task.schemas'
import { nextPlanned } from '#/features/versions/version.rules'
import { cn } from '#/lib/utils'

// Like the overview: every planned version and this many of the latest releases (the versions page has them all).
const releasedShown = 3

type NavVersion = ProjectNavItem['versions'][number]

// Projects of the sidebar (2026-11-17). A project opens its overview; its chevron unfolds its versions, which open the
// tasks of that version. The project of the page is unfolded. In the icon rail, a project shows its key.
export function ProjectNav({
  workspace,
  projects,
  activeKey,
  tasksSearch,
}: {
  workspace: string
  projects: ProjectNavItem[]
  activeKey: string | undefined
  // Search of the tasks page, when it is open: its view is kept when another version of the project is chosen.
  tasksSearch: TaskSearch | undefined
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      {projects.length === 0 ? (
        <p className="px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          No projects yet.
        </p>
      ) : (
        <SidebarMenu>
          {projects.map((project) => (
            <ProjectNavEntry
              key={project.key}
              workspace={workspace}
              project={project}
              active={project.key === activeKey}
              tasksSearch={project.key === activeKey ? tasksSearch : undefined}
            />
          ))}
        </SidebarMenu>
      )}
    </SidebarGroup>
  )
}

function ProjectNavEntry({
  workspace,
  project,
  active,
  tasksSearch,
}: {
  workspace: string
  project: ProjectNavItem
  active: boolean
  tasksSearch: TaskSearch | undefined
}) {
  const [open, setOpen] = useState(active)
  // Entering a project unfolds its versions; folding it afterwards stays the viewer's choice.
  const [wasActive, setWasActive] = useState(active)
  if (active !== wasActive) {
    setWasActive(active)
    if (active) setOpen(true)
  }

  const selected = tasksSearch?.version
  const current = nextPlanned(project.versions)
  const planned = project.versions.filter((v) => v.status === 'planned')
  const released = project.versions.filter((v) => v.status === 'released')
  const shown = [...planned, ...released.slice(0, releasedShown)]
  // An older release chosen elsewhere (filters, version page) stays visible while it is selected.
  const older = released.slice(releasedShown).find((v) => v.id === selected)
  if (older) shown.push(older)

  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={active && !selected}
          tooltip={`${project.name} (${project.key})`}
          // In the rail the key replaces the icon: up to 6 characters, hence a 40 px button.
          className="group-data-[collapsible=icon]:-mx-1 group-data-[collapsible=icon]:w-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
        >
          <Link
            to="/w/$workspace/p/$project"
            params={{ workspace, project: project.key }}
            activeOptions={{ exact: true }}
          >
            <span
              className={cn(
                'w-10 shrink-0 font-mono text-2xs tracking-tight text-muted-foreground group-data-[collapsible=icon]:w-auto',
                active && 'text-foreground',
              )}
            >
              {project.key}
            </span>
            <span className="group-data-[collapsible=icon]:sr-only">{project.name}</span>
          </Link>
        </SidebarMenuButton>
        {project.versions.length > 0 ? (
          <>
            <CollapsibleTrigger asChild>
              <SidebarMenuAction
                aria-label={`Versions of ${project.name}`}
                className="transition-transform data-[state=open]:rotate-90"
              >
                <ChevronRightIcon aria-hidden />
              </SidebarMenuAction>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub aria-label={`Versions of ${project.name}`}>
                {shown.map((v) => (
                  <VersionNavEntry
                    key={v.id}
                    workspace={workspace}
                    projectKey={project.key}
                    version={v}
                    isCurrent={v.id === current?.id}
                    isSelected={v.id === selected}
                    tasksSearch={tasksSearch}
                  />
                ))}
                {released.length > releasedShown ? (
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton asChild size="sm">
                      <Link
                        to="/w/$workspace/p/$project/versions"
                        params={{ workspace, project: project.key }}
                      >
                        <span className="w-2 shrink-0" aria-hidden />
                        <span>All versions</span>
                      </Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ) : null}
              </SidebarMenuSub>
            </CollapsibleContent>
          </>
        ) : null}
      </SidebarMenuItem>
    </Collapsible>
  )
}

// Version glyphs of the Gantt milestones (restyle 2026-11-16): released = filled diamond, planned = hollow. Grey
// here; the current version (the next planned one, D-28) alone is black, with its name.
function VersionNavEntry({
  workspace,
  projectKey,
  version,
  isCurrent,
  isSelected,
  tasksSearch,
}: {
  workspace: string
  projectKey: string
  version: NavVersion
  isCurrent: boolean
  isSelected: boolean
  tasksSearch: TaskSearch | undefined
}) {
  const released = version.status === 'released'
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton asChild size="sm" isActive={isSelected}>
        <Link
          to="/w/$workspace/p/$project/tasks"
          params={{ workspace, project: projectKey }}
          search={{ version: version.id, view: tasksSearch?.view, zoom: tasksSearch?.zoom }}
        >
          <span
            aria-hidden
            className={cn(
              'ml-0.5 size-2 shrink-0 rotate-45',
              released ? 'bg-border-strong' : 'border border-border-strong',
              isCurrent && 'border-foreground',
            )}
          />
          <span className={cn('font-mono', isCurrent && 'font-semibold text-foreground')}>
            {version.name}
            {isCurrent ? <span className="sr-only"> (current version)</span> : null}
            {released ? <span className="sr-only"> (released)</span> : null}
          </span>
        </Link>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}
