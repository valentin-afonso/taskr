import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { z } from 'zod'

import { AuthShell, FormError } from '#/components/auth-shell'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient } from '#/lib/auth-client'
import { safeRedirect } from '#/lib/workspace'
import { getCurrentUser } from '#/lib/workspace.functions'

export const Route = createFileRoute('/sign-in')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    if (await getCurrentUser()) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
  },
  head: () => ({ meta: [{ title: 'Sign in · Taskr' }] }),
  component: SignIn,
})

function SignIn() {
  const { redirect: redirectTo } = Route.useSearch()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    const { error } = await authClient.signIn.email({
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    })
    if (error) {
      setPending(false)
      // Same message whatever the cause, so the form does not reveal which emails have an account.
      setError(
        error.status === 429
          ? 'Too many attempts. Please wait a moment.'
          : 'Invalid email or password.',
      )
      return
    }
    await router.invalidate()
    await router.navigate({ href: safeRedirect(redirectTo) ?? '/w' })
  }

  return (
    <AuthShell
      title="Sign in"
      footer={
        <>
          No account yet?{' '}
          <Link to="/sign-up" search={{ redirect: redirectTo }} className="underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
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
            autoComplete="current-password"
            required
          />
          {/* D-36: no password reset in v1 (no email service). */}
          <p className="text-xs text-muted-foreground">Password reset is not available yet.</p>
        </div>
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
