import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { authClient } from '#/lib/auth-client'

type Workspace = { id: string; name: string; slug: string }

export function AppHeader({
  current,
  workspaces,
  userName,
}: {
  current: Workspace
  workspaces: Workspace[]
  userName: string
}) {
  const navigate = useNavigate()
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  async function signOut() {
    setSigningOut(true)
    await authClient.signOut()
    await router.invalidate()
    await navigate({ to: '/' })
  }

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="font-bold tracking-tight">
          Taskr
        </Link>
        <WorkspaceSwitcher current={current} workspaces={workspaces} />
        <nav className="flex items-center gap-1 text-sm">
          <Link
            to="/w/$workspace"
            params={{ workspace: current.slug }}
            activeOptions={{ exact: true }}
            className="rounded-md px-3 py-1.5 hover:bg-accent data-[status=active]:font-medium data-[status=active]:bg-accent"
          >
            Projects
          </Link>
          <Link
            to="/w/$workspace/settings"
            params={{ workspace: current.slug }}
            className="rounded-md px-3 py-1.5 hover:bg-accent data-[status=active]:font-medium data-[status=active]:bg-accent"
          >
            Settings
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">{userName}</span>
          <Button variant="outline" size="sm" onClick={signOut} disabled={signingOut}>
            Sign out
          </Button>
        </div>
      </div>
    </header>
  )
}

function WorkspaceSwitcher({
  current,
  workspaces,
}: {
  current: Workspace
  workspaces: Workspace[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="max-w-56" aria-label="Switch workspace">
          <span className="truncate">{current.name}</span>
          <ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Workspaces</DropdownMenuLabel>
        {workspaces.map((w) => (
          <DropdownMenuItem key={w.id} asChild>
            <Link to="/w/$workspace" params={{ workspace: w.slug }}>
              <span className="truncate">{w.name}</span>
              {w.id === current.id && <CheckIcon className="ml-auto" />}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/onboarding">
            <PlusIcon />
            Create or join…
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
