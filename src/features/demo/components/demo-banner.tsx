// Shown on every signed-in page of a demo visitor (D-03): what the sandbox is, when it goes, how to leave it.
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { describeTimeLeft, sandboxExpiresAt } from '#/features/demo/demo.rules'

export function DemoBanner({ createdAt }: { createdAt: Date }) {
  const expiresAt = sandboxExpiresAt(new Date(createdAt))
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  return (
    <aside
      aria-label="Demo"
      className="border-b border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
        <p>
          <span className="font-semibold">Demo sandbox.</span> Private to you, with sample data and
          fictional teammates. It will be deleted{' '}
          {/* Server and browser clocks can round differently: the browser value wins. */}
          <span suppressHydrationWarning>{describeTimeLeft(expiresAt, now)}</span>.
        </p>
        <Link to="/sign-up" className="font-medium underline underline-offset-2">
          Create a real account
        </Link>
      </div>
    </aside>
  )
}
