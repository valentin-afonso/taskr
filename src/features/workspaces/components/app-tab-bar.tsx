import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { LayoutGridIcon, ListTodoIcon, MenuIcon, SearchIcon } from 'lucide-react'
import { useSidebar } from '#/components/ui/sidebar'
import { Skeleton } from '#/components/ui/skeleton'
import { openCommandPalette } from '#/features/command/components/command-store'
import { myDueCountQuery } from '#/features/tasks/task.queries'
import { useShellLocation } from '#/features/workspaces/components/use-shell-location'

// One tab: icon over a short label, the whole cell is the target (56 px high). The press shows at once on the icon;
// the selected tab is black, the others grey. No long-press callout or text selection: these are controls.
const tabClass =
  'relative flex h-full w-full flex-col items-center justify-center gap-1 text-2xs leading-none font-medium text-muted-foreground no-underline [-webkit-touch-callout:none] select-none data-[active=true]:text-foreground [&_svg]:size-5 [&_svg]:transition-transform [&_svg]:duration-150 [&_svg]:ease-out active:[&_svg]:scale-90'

const barClass =
  'fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left) backdrop-blur-md md:hidden'

// Bottom tab bar of the app shell on phones (2026-11-18), below md, where the sidebar is not shown: the projects of
// the workspace, My tasks, search (⌘K) and the menu, which opens the sidebar full width above this bar (Sidebar).
// Pinned to the bottom, above the home indicator (safe area); it steps aside while the keyboard is up (styles.css).
// Its height is --tab-bar-height (styles.css): the page, the toasts and the menu end above it.
export function AppTabBar({ workspace }: { workspace?: string }) {
  const { openMobile, setOpenMobile } = useSidebar()
  const here = useShellLocation()
  const closeMenu = () => setOpenMobile(false)
  // While the menu is open, its tab is the selected one.
  const onProjects = !openMobile && (here.onWorkspaceHome || here.projectKey !== undefined)

  return (
    <nav aria-label="Tab bar" data-slot="tab-bar" className={barClass}>
      <ul className="mx-auto flex h-14 max-w-lg">
        <li className="flex-1">
          {workspace ? (
            <Link
              to="/w/$workspace"
              params={{ workspace }}
              activeOptions={{ exact: true }}
              data-active={onProjects}
              className={tabClass}
              onClick={closeMenu}
            >
              <LayoutGridIcon aria-hidden />
              Projects
            </Link>
          ) : (
            // No workspace left (profile page): /w leads to the onboarding.
            <Link to="/w" className={tabClass} onClick={closeMenu}>
              <LayoutGridIcon aria-hidden />
              Projects
            </Link>
          )}
        </li>
        {workspace ? (
          <li className="flex-1">
            <MyTasksTab
              workspace={workspace}
              active={!openMobile && here.onMyTasks}
              onClick={closeMenu}
            />
          </li>
        ) : null}
        <li className="flex-1">
          <button
            type="button"
            aria-haspopup="dialog"
            className={tabClass}
            onClick={() => {
              closeMenu()
              openCommandPalette()
            }}
          >
            <SearchIcon aria-hidden />
            Search
          </button>
        </li>
        <li className="flex-1">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={openMobile}
            data-active={openMobile}
            className={tabClass}
            onClick={() => setOpenMobile(!openMobile)}
          >
            <MenuIcon aria-hidden />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  )
}

// My tasks (D-68) with the number of open tasks due today or overdue, as a badge on the icon (the same query as the
// sidebar entry).
function MyTasksTab({
  workspace,
  active,
  onClick,
}: {
  workspace: string
  active: boolean
  onClick: () => void
}) {
  const { data: due = 0 } = useQuery(myDueCountQuery(workspace))
  return (
    <Link
      to="/w/$workspace/my-tasks"
      params={{ workspace }}
      data-active={active}
      className={tabClass}
      onClick={onClick}
    >
      <span className="relative">
        <ListTodoIcon aria-hidden />
        {due > 0 ? (
          <span
            aria-hidden
            className="absolute -top-1.5 left-3.5 min-w-4 rounded-full bg-foreground px-1 text-center text-[0.625rem] leading-4 font-semibold text-background tabular-nums ring-2 ring-background"
          >
            {due > 99 ? '99+' : due}
          </span>
        ) : null}
      </span>
      My tasks
      {due > 0 ? (
        <span className="sr-only">
          , {due} {due === 1 ? 'task' : 'tasks'} due today or overdue
        </span>
      ) : null}
    </Link>
  )
}

// The tab bar while the shell loads (AppShellSkeleton): same place and height, so that nothing moves.
export function AppTabBarSkeleton() {
  return (
    <div aria-hidden data-slot="tab-bar" className={barClass}>
      <div className="mx-auto flex h-14 max-w-lg">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-1 flex-col items-center justify-center gap-1.5">
            <Skeleton className="size-5" />
            <Skeleton className="h-2 w-10" />
          </div>
        ))}
      </div>
    </div>
  )
}
