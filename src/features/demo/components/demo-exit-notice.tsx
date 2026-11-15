// On the sign-in and sign-up pages of a demo visitor: O-02 → D-62, a sandbox is not converted into an account.
export function DemoExitNotice({ action }: { action: 'sign-in' | 'sign-up' }) {
  return (
    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      You are in the demo. {action === 'sign-up' ? 'Creating an account' : 'Signing in'} ends it:
      your sandbox is deleted, and{' '}
      {action === 'sign-up' ? 'your new account starts empty' : 'nothing is copied'}.
    </p>
  )
}
