import { Link } from '@tanstack/react-router'

import { Logo } from '#/components/logo'
import { Button } from '#/components/ui/button'
import { TryDemo } from '#/features/demo/components/try-demo'

export function LandingPage({
  signedIn,
  inDemo,
  siteKey,
}: {
  signedIn: boolean
  // A demo visitor goes back to their sandbox (D-03).
  inDemo: boolean
  siteKey: string
}) {
  const openLabel = inDemo ? 'Back to the demo' : 'Open Taskr'
  return (
    <main id="main" tabIndex={-1} className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Logo className="size-6" />
          Taskr
        </span>
        <nav className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild size="sm">
              <Link to="/w">{openLabel}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/sign-up">Sign up</Link>
              </Button>
            </>
          )}
        </nav>
      </header>
      <section className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-4 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Plan, ship and track your projects
        </h1>
        <p className="text-lg text-muted-foreground">
          Versions, tasks, kanban, Gantt, changelog and contribution grids, for small teams.
        </p>
        {signedIn ? (
          <Button asChild size="lg">
            <Link to="/w">{openLabel}</Link>
          </Button>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <Button asChild size="lg">
              <Link to="/sign-up">Get started</Link>
            </Button>
            <TryDemo siteKey={siteKey} />
          </div>
        )}
      </section>
    </main>
  )
}
