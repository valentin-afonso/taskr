import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { SearchIcon } from 'lucide-react'
import { useState } from 'react'

import { Kbd } from '#/components/kbd'
import { Logo } from '#/components/logo'
import { Button } from '#/components/ui/button'
import { authClient } from '#/features/auth/auth-client'
import { openCommandPalette } from '#/features/command/components/command-store'
import { EndDemoButton } from '#/features/demo/components/end-demo-button'
import {
  type WorkspaceSummary,
  WorkspaceSwitcher,
} from '#/features/workspaces/components/workspace-switcher'

// The active page is underlined in black; the others stay grey (restyle 2026-11-16).
const navLinkClass =
  'px-1 py-1.5 text-muted-foreground hover:text-foreground data-[status=active]:font-medium data-[status=active]:text-foreground data-[status=active]:shadow-[inset_0_-2px_0_var(--foreground)]'

// Without a current workspace (profile pages), the header only links back to the workspaces.
export function AppHeader({
  current,
  workspaces = [],
  user,
}: {
  current?: WorkspaceSummary
  workspaces?: WorkspaceSummary[]
  // A demo visitor (D-03) ends the demo instead of signing out: they could not sign back in.
  user: { id: string; name: string; isAnonymous?: boolean }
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
      {/* Wraps on small screens instead of overflowing (WCAG 1.4.10 reflow, D-64). */}
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Link
          to="/"
          className="flex items-center gap-2 text-base font-extrabold tracking-tight text-foreground"
        >
          <Logo className="size-5" />
          Taskr
        </Link>
        {current ? (
          <>
            <WorkspaceSwitcher current={current} workspaces={workspaces} />
            <nav className="flex items-center gap-4 text-sm">
              <Link
                to="/w/$workspace"
                params={{ workspace: current.slug }}
                activeOptions={{ exact: true }}
                className={navLinkClass}
              >
                Projects
              </Link>
              <Link
                to="/w/$workspace/settings"
                params={{ workspace: current.slug }}
                className={navLinkClass}
              >
                Settings
              </Link>
            </nav>
          </>
        ) : (
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/w" className={navLinkClass}>
              Workspaces
            </Link>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3 text-sm">
          <Button
            variant="outline"
            size="sm"
            onClick={openCommandPalette}
            aria-keyshortcuts="Control+K Meta+K /"
            className="text-muted-foreground"
          >
            <SearchIcon aria-hidden />
            <span className="hidden sm:inline">Search…</span>
            <span className="sr-only sm:hidden">Search</span>
            <Kbd keys={['Mod', 'K']} className="hidden md:inline-flex" />
          </Button>
          <Link
            to="/u/$userId"
            params={{ userId: user.id }}
            className="max-w-40 truncate text-muted-foreground hover:text-foreground hover:underline"
          >
            {user.name}
          </Link>
          {user.isAnonymous ? (
            <EndDemoButton />
          ) : (
            <Button variant="outline" size="sm" onClick={signOut} disabled={signingOut}>
              Sign out
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
