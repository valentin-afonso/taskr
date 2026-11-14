import { createFileRoute, Link } from '@tanstack/react-router'

import { Button } from '#/components/ui/button'
import { getCurrentUser } from '#/lib/workspace.functions'

export const Route = createFileRoute('/')({
  loader: () => getCurrentUser(),
  component: Home,
})

function Home() {
  const user = Route.useLoaderData()

  return (
    <main className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <span className="text-lg font-bold tracking-tight">Taskr</span>
        <nav className="flex items-center gap-2">
          {user ? (
            <Button asChild size="sm">
              <Link to="/w">Open Taskr</Link>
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
        <Button asChild size="lg">
          <Link to={user ? '/w' : '/sign-up'}>{user ? 'Open Taskr' : 'Get started'}</Link>
        </Button>
      </section>
    </main>
  )
}
