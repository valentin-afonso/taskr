import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { authClient } from '#/features/auth/auth-client'
import {
  type WorkspaceSummary,
  WorkspaceSwitcher,
} from '#/features/workspaces/components/workspace-switcher'

export function AppHeader({
  current,
  workspaces,
  userName,
}: {
  current: WorkspaceSummary
  workspaces: WorkspaceSummary[]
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
