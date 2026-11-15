import { XIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { Button } from '#/components/ui/button'

// Minimal toasts: a message, an optional action (e.g. "Undo" after a delete, D-22), dismissed after a few seconds.
// Toasts are only pushed from event handlers in the browser, so the module-level store stays empty on the server.
type Toast = {
  id: number
  message: string
  action?: { label: string; onClick: () => void }
}

const duration = 8000
const empty: Toast[] = []
let toasts: Toast[] = empty
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export function toast(message: string, action?: Toast['action']): number {
  const id = nextId++
  toasts = [...toasts, { id, message, action }].slice(-3)
  emit()
  setTimeout(() => dismissToast(id), duration)
  return id
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => empty,
  )
  return (
    <section
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex items-center gap-3 rounded-md border bg-background px-4 py-2 text-sm shadow-lg"
        >
          <span>{t.message}</span>
          {t.action ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                dismissToast(t.id)
                t.action?.onClick()
              }}
            >
              {t.action.label}
            </Button>
          ) : null}
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-4" />
            <span className="sr-only">Dismiss</span>
          </button>
        </div>
      ))}
    </section>
  )
}
