import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { z } from 'zod'

import { AuthShell, FormError } from '#/components/auth-shell'
import { Turnstile } from '#/components/turnstile'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient, errorMessage } from '#/lib/auth-client'
import { safeRedirect } from '#/lib/workspace'
import { getCurrentUser, getTurnstileSiteKey } from '#/lib/workspace.functions'

export const Route = createFileRoute('/sign-up')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    if (await getCurrentUser()) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
  },
  loader: () => getTurnstileSiteKey(),
  head: () => ({ meta: [{ title: 'Sign up · Taskr' }] }),
  component: SignUp,
})

function SignUp() {
  const siteKey = Route.useLoaderData()
  const { redirect: redirectTo } = Route.useSearch()
  const router = useRouter()
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!captchaToken) {
      setError('Please complete the verification.')
      return
    }
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    const { error } = await authClient.signUp.email(
      {
        name: String(form.get('name') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        password: String(form.get('password') ?? ''),
      },
      { headers: { 'x-captcha-response': captchaToken } },
    )
    if (error) {
      setPending(false)
      setError(errorMessage(error, 'Could not create your account.'))
      // A Turnstile token is single-use: get a fresh one for the next attempt.
      setCaptchaReset((n) => n + 1)
      return
    }
    await router.invalidate()
    await router.navigate({ href: safeRedirect(redirectTo) ?? '/w' })
  }

  return (
    <AuthShell
      title="Create your account"
      description="Email and password, no email verification needed."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" search={{ redirect: redirectTo }} className="underline">
            Sign in
          </Link>
        </>
      }
    >
      {siteKey ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" required maxLength={64} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
            />
            <p className="text-xs text-muted-foreground">At least 8 characters.</p>
          </div>
          <Turnstile siteKey={siteKey} onToken={setCaptchaToken} resetKey={captchaReset} />
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      ) : (
        <FormError message="Sign-up is not configured (missing Turnstile site key)." />
      )}
    </AuthShell>
  )
}
