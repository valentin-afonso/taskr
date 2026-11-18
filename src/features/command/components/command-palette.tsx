import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  Building2,
  ChartGantt,
  Columns3,
  FolderKanban,
  Keyboard,
  LayoutDashboard,
  List,
  ListTodo,
  type LucideIcon,
  Plus,
  ScrollText,
  Settings,
  Tag,
  User,
} from 'lucide-react'
import { useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { Kbd } from '#/components/kbd'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '#/components/ui/dialog'
import { searchTasks } from '#/features/command/command.functions'
import { matchesQuery, type ShortcutId, shortcutOf } from '#/features/command/command.rules'
import { searchQuerySchema } from '#/features/command/command.schemas'
import { listProjects } from '#/features/projects/project.functions'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import { formatTaskKey } from '#/features/tasks/task.rules'
import type { TaskSearch, TaskView } from '#/features/tasks/task.schemas'
import { useDebouncedValue } from '#/lib/use-debounced-value'

// Where the viewer is, as the signed-in layout knows it (no workspace on the profile and onboarding pages).
export type CommandContext = {
  user: { id: string; name: string }
  workspace?: { slug: string; name: string }
  workspaces: { id: string; slug: string; name: string }[]
  project?: { key: string; name: string; myRole: ProjectRole }
  // The search of the task page of `project`, when it is the current page: kept when switching views.
  tasksSearch?: TaskSearch
}

type PaletteItem = {
  id: string
  label: string
  keywords?: string
  icon: LucideIcon
  shortcut?: ShortcutId
  run: () => void
}

type PaletteGroup = { heading: string; items: PaletteItem[] }

const projectsQuery = (workspace: string) =>
  queryOptions({
    queryKey: ['workspace', workspace, 'projects'],
    queryFn: () => listProjects({ data: { workspace } }),
    staleTime: 30_000,
  })

const searchQuery = (workspace: string, q: string) =>
  queryOptions({
    queryKey: ['workspace', workspace, 'search', q],
    queryFn: () => searchTasks({ data: { workspace, q } }),
    staleTime: 10_000,
  })

// URL search of /tasks for a view: the current filters are kept on the task page of the same project.
export function tasksSearchFor(view: TaskView, current: TaskSearch | undefined): TaskSearch {
  const base = current ?? {}
  return {
    ...base,
    view: view === 'list' ? undefined : view,
    zoom: view === 'gantt' ? base.zoom : undefined,
    task: undefined,
    new: undefined,
  }
}

// ⌘K (D-27, D-64): pages, projects, workspaces and actions filtered in the browser, tasks of the workspace searched
// on the server. Opened by ⌘K / Ctrl+K, "/" and the header button; closed by Escape or after a choice.
export function CommandPalette({
  open,
  onOpenChange,
  onShowHelp,
  context,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onShowHelp: () => void
  context: CommandContext
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        placement="top"
        className="top-[15%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search tasks and projects, go to a page or run an action. Use the arrow keys to choose,
          Enter to confirm, Escape to close.
        </DialogDescription>
        {/* Mounted only while open: the query starts empty every time. */}
        {open ? (
          <PaletteBody
            context={context}
            close={() => onOpenChange(false)}
            onShowHelp={onShowHelp}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function PaletteBody({
  context,
  close,
  onShowHelp,
}: {
  context: CommandContext
  close: () => void
  onShowHelp: () => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const debounced = useDebouncedValue(query.trim(), 200)
  const { workspace, project } = context
  const searchable = workspace !== undefined && searchQuerySchema.safeParse(debounced).success

  const projects = useQuery({
    ...projectsQuery(workspace?.slug ?? ''),
    enabled: workspace !== undefined,
  })
  const tasks = useQuery({
    ...searchQuery(workspace?.slug ?? '', debounced),
    enabled: searchable,
    placeholderData: keepPreviousData,
  })

  const go = (action: () => unknown) => () => {
    close()
    void action()
  }

  const groups: PaletteGroup[] = []
  if (workspace && project) {
    const params = { workspace: workspace.slug, project: project.key }
    const toTasks = (view: TaskView) =>
      go(() =>
        navigate({
          to: '/w/$workspace/p/$project/tasks',
          params,
          search: tasksSearchFor(view, context.tasksSearch),
        }),
      )
    const actions: PaletteItem[] = []
    if (can(project.myRole, 'task.create')) {
      actions.push({
        id: 'create-task',
        label: `New task in ${project.key}`,
        keywords: 'create add issue',
        icon: Plus,
        shortcut: 'create',
        run: go(() =>
          navigate({
            to: '/w/$workspace/p/$project/tasks',
            params,
            search: { ...context.tasksSearch, task: undefined, new: true },
          }),
        ),
      })
    }
    if (actions.length > 0) groups.push({ heading: 'Actions', items: actions })

    const pages: PaletteItem[] = [
      {
        id: 'project-overview',
        label: 'Overview',
        keywords: 'stats progress activity grid',
        icon: LayoutDashboard,
        run: go(() => navigate({ to: '/w/$workspace/p/$project', params })),
      },
      {
        id: 'project-list',
        label: 'Tasks: list',
        keywords: 'table',
        icon: List,
        shortcut: 'list',
        run: toTasks('list'),
      },
      {
        id: 'project-board',
        label: 'Tasks: board',
        keywords: 'kanban columns',
        icon: Columns3,
        shortcut: 'board',
        run: toTasks('kanban'),
      },
      {
        id: 'project-gantt',
        label: 'Tasks: Gantt',
        keywords: 'timeline schedule dates',
        icon: ChartGantt,
        shortcut: 'gantt',
        run: toTasks('gantt'),
      },
      {
        id: 'project-versions',
        label: 'Versions',
        keywords: 'release',
        icon: Tag,
        run: go(() => navigate({ to: '/w/$workspace/p/$project/versions', params })),
      },
      {
        id: 'project-changelog',
        label: 'Changelog',
        keywords: 'release notes',
        icon: ScrollText,
        run: go(() => navigate({ to: '/w/$workspace/p/$project/changelog', params })),
      },
    ]
    if (can(project.myRole, 'project.settings')) {
      pages.push({
        id: 'project-settings',
        label: 'Project settings',
        keywords: 'members columns tags public changelog delete',
        icon: Settings,
        run: go(() => navigate({ to: '/w/$workspace/p/$project/settings', params })),
      })
    }
    groups.push({ heading: `${project.key} · ${project.name}`, items: pages })
  }

  if (workspace) {
    groups.push({
      heading: 'Projects',
      items: (projects.data ?? []).map((p) => ({
        id: `project-${p.key}`,
        label: p.name,
        keywords: `${p.key} project`,
        icon: FolderKanban,
        run: go(() =>
          navigate({
            to: '/w/$workspace/p/$project',
            params: { workspace: workspace.slug, project: p.key },
          }),
        ),
      })),
    })
    groups.push({
      heading: workspace.name,
      items: [
        {
          id: 'workspace-projects',
          label: 'All projects',
          keywords: 'workspace home',
          icon: FolderKanban,
          run: go(() => navigate({ to: '/w/$workspace', params: { workspace: workspace.slug } })),
        },
        {
          id: 'my-tasks',
          label: 'My tasks',
          keywords: 'assigned to me due today overdue todo',
          icon: ListTodo,
          shortcut: 'my-tasks',
          run: go(() =>
            navigate({ to: '/w/$workspace/my-tasks', params: { workspace: workspace.slug } }),
          ),
        },
        {
          id: 'workspace-settings',
          label: 'Workspace settings',
          keywords: 'members invitations invite',
          icon: Settings,
          run: go(() =>
            navigate({ to: '/w/$workspace/settings', params: { workspace: workspace.slug } }),
          ),
        },
      ],
    })
  }

  const otherWorkspaces = context.workspaces.filter((w) => w.slug !== workspace?.slug)
  groups.push({
    heading: 'Workspaces',
    items: [
      ...otherWorkspaces.map((w) => ({
        id: `workspace-${w.slug}`,
        label: `Switch to ${w.name}`,
        keywords: 'workspace',
        icon: Building2,
        run: go(() => navigate({ to: '/w/$workspace', params: { workspace: w.slug } })),
      })),
      {
        id: 'workspaces',
        label: 'All workspaces',
        keywords: 'switch',
        icon: Building2,
        run: go(() => navigate({ to: '/w' })),
      },
    ],
  })

  groups.push({
    heading: 'Account',
    items: [
      {
        id: 'profile',
        label: 'My profile',
        keywords: 'activity contributions time zone',
        icon: User,
        run: go(() => navigate({ to: '/u/$userId', params: { userId: context.user.id } })),
      },
      {
        id: 'shortcuts',
        label: 'Keyboard shortcuts',
        keywords: 'help keys',
        icon: Keyboard,
        shortcut: 'help',
        run: onShowHelp,
      },
    ],
  })

  const visibleGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) =>
        matchesQuery(query, item.label, item.keywords ?? '', g.heading),
      ),
    }))
    .filter((g) => g.items.length > 0)
  const taskResults = searchable && query.trim() !== '' ? (tasks.data ?? []) : []
  const searching = searchable && tasks.isFetching
  const count = visibleGroups.reduce((n, g) => n + g.items.length, 0) + taskResults.length

  return (
    // vimBindings off: cmdk would take Ctrl+K (previous item) and block the toggle of the palette.
    <Command shouldFilter={false} loop vimBindings={false} label="Command palette">
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={
          workspace ? 'Search tasks, projects and pages…' : 'Search pages and workspaces…'
        }
      />
      {/* dvh: on Android the software keyboard shrinks it (interactive-widget, __root.tsx). */}
      <CommandList className="max-h-[min(60dvh,420px)]">
        <CommandEmpty>{searching ? 'Searching…' : 'No results.'}</CommandEmpty>
        {visibleGroups.map((g) => (
          <CommandGroup key={g.heading} heading={g.heading}>
            {g.items.map((item) => (
              <CommandItem key={item.id} value={item.id} onSelect={item.run}>
                <item.icon aria-hidden />
                <span className="truncate">{item.label}</span>
                {item.shortcut ? (
                  <Kbd
                    keys={shortcutOf(item.shortcut).keys}
                    sequence={shortcutOf(item.shortcut).sequence}
                    className="ml-auto"
                  />
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
        {taskResults.length > 0 && workspace ? (
          <CommandGroup heading="Tasks">
            {taskResults.map((t) => {
              const key = formatTaskKey(t.projectKey, t.number)
              const samePage = project?.key === t.projectKey && context.tasksSearch
              return (
                <CommandItem
                  key={key}
                  value={`task-${key}`}
                  onSelect={go(() =>
                    navigate({
                      to: '/w/$workspace/p/$project/tasks',
                      params: { workspace: workspace.slug, project: t.projectKey },
                      // On the task page of the same project, the Sheet opens over the current view.
                      search: samePage
                        ? { ...context.tasksSearch, task: t.number, new: undefined }
                        : { task: t.number },
                    }),
                  )}
                >
                  <ColorDot color={t.statusColor} />
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{key}</span>
                  <span className="truncate">{t.title}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {t.statusName}
                  </span>
                </CommandItem>
              )
            })}
          </CommandGroup>
        ) : null}
      </CommandList>
      {/* The number of results, read by screen readers as the query changes. */}
      <p className="sr-only" aria-live="polite" aria-atomic>
        {query.trim() === ''
          ? ''
          : searching
            ? 'Searching…'
            : `${count} ${count === 1 ? 'result' : 'results'}`}
      </p>
    </Command>
  )
}
