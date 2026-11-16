// Replaces "Sign out" for a demo visitor: an anonymous visitor cannot sign back in, so leaving ends the demo.
// Deleting the anonymous user deletes the sandbox too (trigger, D-62), which frees a place under the cap (D-30).
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { authClient, errorMessage } from '#/features/auth/auth-client'

export function EndDemoButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        End demo
      </Button>
      <EndDemoDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

// The confirmation, also opened from the account menu of the sidebar.
export function EndDemoDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function endDemo() {
    setPending(true)
    setError(null)
    const { error } = await authClient.deleteAnonymousUser()
    if (error) {
      setPending(false)
      setError(errorMessage(error, 'Could not end the demo.'))
      return
    }
    await router.invalidate()
    await navigate({ to: '/' })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>End the demo?</DialogTitle>
          <DialogDescription>
            Your sandbox and everything you changed in it are deleted now. You can start a new demo
            from the home page.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Keep exploring
          </Button>
          <Button variant="destructive" onClick={endDemo} disabled={pending}>
            {pending ? 'Ending…' : 'End demo'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
