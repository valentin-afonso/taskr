import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon, UserIcon } from 'lucide-react'
import { useState } from 'react'

import { Avatar, AvatarFallback } from '#/components/ui/avatar'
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
import { initialsOf } from '#/components/user-avatar'
import { authClient } from '#/features/auth/auth-client'
import { EndDemoDialog } from '#/features/demo/components/end-demo-button'

// Foot of the sidebar (2026-11-17): the signed-in person and their menu. "Settings" opens the time zone on their
// profile, the only personal setting. A demo visitor (D-03) ends the demo instead of signing out: they could not
// sign back in.
export function UserMenu({
  user,
}: {
  user: { id: string; name: string; email: string; isAnonymous: boolean }
}) {
  const { isMobile, state } = useSidebar()
  const navigate = useNavigate()
  const router = useRouter()
  const [endingDemo, setEndingDemo] = useState(false)
  const detail = user.isAnonymous ? 'Demo account' : user.email

  async function signOut() {
    await authClient.signOut()
    await router.invalidate()
    await navigate({ to: '/' })
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                tooltip={user.name}
                className="data-[state=open]:bg-sidebar-accent"
              >
                <Avatar>
                  <AvatarFallback className="border border-border-strong bg-background">
                    <span aria-hidden>{initialsOf(user.name)}</span>
                  </AvatarFallback>
                </Avatar>
                <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:sr-only">
                  <span className="sr-only">Account menu: </span>
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{detail}</span>
                </span>
                <ChevronsUpDownIcon
                  aria-hidden
                  className="ml-auto group-data-[collapsible=icon]:hidden"
                />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              side={state === 'collapsed' && !isMobile ? 'right' : 'top'}
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            >
              <DropdownMenuLabel className="grid font-normal leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{detail}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/u/$userId" params={{ userId: user.id }}>
                  <UserIcon aria-hidden />
                  Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/u/$userId" params={{ userId: user.id }} hash="settings">
                  <SettingsIcon aria-hidden />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {user.isAnonymous ? (
                <DropdownMenuItem onSelect={() => setEndingDemo(true)}>
                  <LogOutIcon aria-hidden />
                  End demo
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOutIcon aria-hidden />
                  Sign out
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      {user.isAnonymous ? <EndDemoDialog open={endingDemo} onOpenChange={setEndingDemo} /> : null}
    </>
  )
}
