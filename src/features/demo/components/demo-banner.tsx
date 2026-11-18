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
    <aside aria-label="Demo" className="border-b bg-sunken text-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-[max(--spacing(4),var(--safe-left),var(--safe-right))] py-2 text-sm">
        <p>
          <span className="font-semibold">Demo sandbox.</span> Private to you, with sample data and
          fictional teammates. It will be deleted{' '}
          {/* Server and browser clocks can round differently: the browser value wins. */}
          <span suppressHydrationWarning>{describeTimeLeft(expiresAt, now)}</span>.
        </p>
        <Link to="/sign-up" className="font-medium underline">
          Create a real account
        </Link>
      </div>
    </aside>
  )
}
