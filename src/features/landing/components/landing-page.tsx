import { Link } from '@tanstack/react-router'

import { Logo } from '#/components/logo'
import { Button } from '#/components/ui/button'
import { TryDemo } from '#/features/demo/components/try-demo'
import { HeroGrid } from '#/features/landing/components/hero-grid'
import { LandingFeatures } from '#/features/landing/components/landing-features'

// Every block of the page hangs on the same left edge.
const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6'

// Touch screen (2026-11-18): the small controls of the header and the footer keep their look, but a finger gets a
// hit area about 44 px tall (an invisible ::after around them).
const headerHitArea =
  'pointer-coarse:relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1.5'
// Phone (2026-11-18): the actions of the hero fill the width and share it equally, 44 px tall.
const phoneAction = 'max-sm:h-11 max-sm:flex-1 max-sm:px-4'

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
                <Button asChild size="sm" className={headerHitArea}>
                  <Link to="/w">{openLabel}</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm" className={headerHitArea}>
                    <Link to="/sign-in">Sign in</Link>
                  </Button>
                  <Button asChild size="sm" className={headerHitArea}>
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
            {/* Phone: the title grows with the width (44 px at 320, 49 at 390, 54 at 430) so that its longest line
              nearly fills it; from 640 px, the same scale as before, which it meets there (56 / 55 px). */}
            <h1 className="max-w-[12em] text-[clamp(2.75rem,1.6rem+4.6vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance max-sm:text-[clamp(2.75rem,12.5vw,3.5rem)]">
              Plan, ship and track your projects
            </h1>
            <p className="mt-6 max-w-136 text-base text-muted-foreground">
              Versions, tasks, kanban, Gantt, changelog and contribution grids, for small teams.
            </p>
            <div className="mt-8">
              {signedIn ? (
                <Button asChild size="lg" className={`${phoneAction} max-sm:w-full`}>
                  <Link to="/w">{openLabel}</Link>
                </Button>
              ) : (
                <TryDemo siteKey={siteKey} actionClassName={phoneAction}>
                  <Button asChild size="lg" className={phoneAction}>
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
        {/* One row on every screen: both fit side by side down to 320 px; it wraps only if they no longer do. */}
        <div
          className={`${container} flex flex-wrap items-center justify-between gap-2 py-8 text-sm text-muted-foreground`}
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
              className="font-medium pointer-coarse:relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3.5"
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
