// "Try the demo" (J-01): Turnstile first (D-30), then the server function signs the visitor in anonymously and
// clones their sandbox, then we go to its main project.
import { useNavigate, useRouter } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Turnstile } from '#/features/auth/components/turnstile'
import { startDemo } from '#/features/demo/demo.functions'
import { isFailure } from '#/lib/action-result'

// `children`: the actions shown before the demo button, on the same row (the landing's "Get started"); the hint and
// the captcha go under the whole row. `actionClassName`: extra classes of the demo button, to size it like them. On a
// phone the row takes the whole width, so that they can share it (2026-11-18).
export function TryDemo({
  siteKey,
  children,
  actionClassName,
}: {
  siteKey: string
  children?: ReactNode
  actionClassName?: string
}) {
  const navigate = useNavigate()
  const router = useRouter()
  const [verifying, setVerifying] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)

  async function onToken(token: string | null) {
    if (!token) return
    setPending(true)
    setError(null)
    try {
      const result = await startDemo({ data: { captchaToken: token } })
      if (isFailure(result)) {
        setError(result.error)
        // A Turnstile token is single-use: get a fresh one for the next attempt.
        setResetKey((n) => n + 1)
        setPending(false)
        return
      }
      await router.invalidate()
      if ('signedIn' in result) {
        await navigate({ to: '/w' })
      } else if (result.project) {
        await navigate({
          to: '/w/$workspace/p/$project',
          params: { workspace: result.workspace, project: result.project },
        })
      } else {
        await navigate({ to: '/w/$workspace', params: { workspace: result.workspace } })
      }
    } catch {
      setError('Could not start the demo. Try again.')
      setResetKey((n) => n + 1)
      setPending(false)
    }
  }

  if (!siteKey) return children ?? null
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
        {children}
        <Button
          size="lg"
          variant="outline"
          className={actionClassName}
          onClick={() => setVerifying(true)}
          disabled={verifying && !error}
          aria-describedby="try-demo-hint"
        >
          {pending ? 'Preparing your sandbox…' : verifying && !error ? 'Checking…' : 'Try the demo'}
        </Button>
      </div>
      {verifying && <Turnstile siteKey={siteKey} onToken={onToken} resetKey={resetKey} />}
      <FormError message={error} />
      <p id="try-demo-hint" className="max-w-sm text-xs text-muted-foreground">
        No sign-up needed: a private sandbox with a year of sample data and four fictional
        teammates, deleted after 24 hours.
      </p>
    </div>
  )
}
