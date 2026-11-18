import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { Logo } from '#/components/logo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'

// Centered card layout for sign-in, sign-up, onboarding and invitation pages.
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      // svh: the smallest viewport of a phone (browser bar shown), so that nothing is cut; the padding covers the safe
      // areas of an installed app (2026-11-18).
      className="flex min-h-svh flex-col items-center justify-center gap-8 bg-sunken px-[max(--spacing(4),var(--safe-left),var(--safe-right))] pt-[calc(--spacing(12)_+_var(--safe-top))] pb-[calc(--spacing(12)_+_var(--safe-bottom))]"
    >
      <Link
        to="/"
        className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-foreground"
      >
        <Logo className="size-6" />
        Taskr
      </Link>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
      {footer ? <div className="text-sm text-muted-foreground">{footer}</div> : null}
    </main>
  )
}
