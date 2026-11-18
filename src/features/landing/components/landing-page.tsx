import { Link } from '@tanstack/react-router'

import { Logo } from '#/components/logo'
import { Button } from '#/components/ui/button'
import { TryDemo } from '#/features/demo/components/try-demo'
import { HeroGrid } from '#/features/landing/components/hero-grid'
import { LandingFeatures } from '#/features/landing/components/landing-features'

// Every block of the page hangs on the same left edge.
const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6'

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
    // The side safe areas pad the page, the bottom one the footer; the top one pads the header only, so that the hero
    // grid goes up under the notch (2026-11-18).
    <>
      <main id="main" tabIndex={-1} className="flex flex-col pr-(--safe-right) pl-(--safe-left)">
        {/* svh: the first screen fits with the browser bar shown. */}
        <div className="relative isolate flex min-h-svh flex-col">
          <HeroGrid className="absolute inset-0 -z-10" />
          <header className={`${container} flex items-center justify-between pt-(--safe-top)`}>
            <span className="flex h-16 items-center gap-2 text-base font-extrabold tracking-tight">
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
          {/* Phone and portrait tablet: the text sits at the bottom of the first screen, under the grid. Wide landscape
            screen: centered, beside it. HeroGrid keeps its activity away from the data-hero-text box. */}
          <div
            data-hero-text
            className={`${container} flex flex-1 flex-col justify-end pt-12 pb-12 md:landscape:justify-center md:landscape:pb-[8svh]`}
          >
            <h1 className="max-w-[12em] text-[clamp(2.75rem,1.6rem+4.6vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance">
              Plan, ship and track your projects
            </h1>
            <p className="mt-6 max-w-136 text-base text-muted-foreground">
              Versions, tasks, kanban, Gantt, changelog and contribution grids, for small teams.
            </p>
            <div className="mt-8">
              {signedIn ? (
                <Button asChild size="lg">
                  <Link to="/w">{openLabel}</Link>
                </Button>
              ) : (
                <TryDemo siteKey={siteKey}>
                  <Button asChild size="lg">
                    <Link to="/sign-up">Get started</Link>
                  </Button>
                </TryDemo>
              )}
            </div>
          </div>
        </div>
        <LandingFeatures />
      </main>
      {/* Outside <main>, so that it is the contentinfo landmark. */}
      <footer className="border-t pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left)">
        <div
          className={`${container} flex flex-col gap-2 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between`}
        >
          <span className="flex items-center gap-2 font-bold text-foreground">
            <Logo className="size-4" />
            Taskr
          </span>
          {/* The portfolio opens in a new tab, at the owner's request (D-73); screen readers are told. */}
          <p>
            Built by{' '}
            <a
              href="https://valentinafonso.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium"
            >
              @valentin_afso
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </footer>
    </>
  )
}
