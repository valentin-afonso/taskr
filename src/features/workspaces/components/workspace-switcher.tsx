import { Link } from '@tanstack/react-router'
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '#/components/ui/sidebar'
import { useShellLocation } from '#/features/workspaces/components/use-shell-location'

export type WorkspaceSummary = { id: string; name: string; slug: string }

const roleLabels: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }

// Head of the sidebar (2026-11-17): the current workspace, by name (by its initial in the icon rail), and the menu to
// switch. Switching keeps the workspace settings page; from any other page (a project belongs to one workspace) it
// opens the projects of the other workspace. Every entry is a link.
export function WorkspaceSwitcher({
  current,
  workspaces,
  canCreate,
}: {
  current?: WorkspaceSummary & { myRole: string }
  workspaces: WorkspaceSummary[]
  // A demo visitor cannot create or join a workspace (D-03).
  canCreate: boolean
}) {
  const { isMobile, state } = useSidebar()
  const { onWorkspaceSettings } = useShellLocation()
  const name = current?.name ?? 'Workspaces'

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip={name}
              className="data-[state=open]:bg-sidebar-accent"
            >
              <span
                aria-hidden
                className="hidden size-8 shrink-0 items-center justify-center rounded-md border border-border-strong bg-background text-sm font-bold group-data-[collapsible=icon]:flex"
              >
                {(current?.name.trim()[0] ?? 'W').toUpperCase()}
              </span>
              <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:sr-only">
                <span className="sr-only">Switch workspace. Current: </span>
                <span className="truncate font-bold">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {current ? (roleLabels[current.myRole] ?? current.myRole) : 'Choose a workspace'}
                </span>
              </span>
              <ChevronsUpDownIcon
                aria-hidden
                className="ml-auto group-data-[collapsible=icon]:hidden"
              />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side={state === 'collapsed' && !isMobile ? 'right' : 'bottom'}
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
          >
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>
            {workspaces.map((w) => {
              const content = (
                <>
                  <span className="truncate">{w.name}</span>
                  {w.id === current?.id ? (
                    <>
                      <CheckIcon aria-hidden className="ml-auto" />
                      <span className="sr-only">(current)</span>
                    </>
                  ) : null}
                </>
              )
              return (
                <DropdownMenuItem key={w.id} asChild>
                  {onWorkspaceSettings ? (
                    <Link to="/w/$workspace/settings" params={{ workspace: w.slug }}>
                      {content}
                    </Link>
                  ) : (
                    <Link to="/w/$workspace" params={{ workspace: w.slug }}>
                      {content}
                    </Link>
                  )}
                </DropdownMenuItem>
              )
            })}
            {canCreate ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/onboarding">
                    <PlusIcon aria-hidden />
                    Create or join…
                  </Link>
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
