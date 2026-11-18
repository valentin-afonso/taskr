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
// Dismissal timers. Paused while the pointer or the keyboard focus is on the toasts (WCAG 2.2.1, D-64): an "Undo"
// does not vanish under the cursor, and restarts with a full delay afterwards.
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let paused = false

function emit() {
  for (const listener of listeners) listener()
}

function startTimer(id: number) {
  clearTimeout(timers.get(id))
  timers.set(
    id,
    setTimeout(() => dismissToast(id), duration),
  )
}

export function dismissToast(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  toasts = toasts.filter((t) => t.id !== id)
  // A toast removed under the pointer gets no pointerleave: nothing left to pause.
  if (toasts.length === 0) paused = false
  emit()
}

export function toast(message: string, action?: Toast['action']): number {
  const id = nextId++
  toasts = [...toasts, { id, message, action }].slice(-3)
  emit()
  if (!paused) startTimer(id)
  return id
}

function pauseToasts() {
  paused = true
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
}

function resumeToasts() {
  paused = false
  for (const t of toasts) startTimer(t.id)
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
    // The section is the live region: the toasts have no role of their own, or they would be read twice. The
    // pointer only reaches the toasts (pointer-events), so entering the section means entering a toast.
    <section
      aria-label="Notifications"
      aria-live="polite"
      onPointerEnter={pauseToasts}
      onPointerLeave={resumeToasts}
      onFocus={pauseToasts}
      onBlur={resumeToasts}
      // Above the tab bar of the app shell and the home indicator (2026-11-18); both are 0 on a desktop.
      className="pointer-events-none fixed inset-x-0 bottom-[calc(--spacing(4)_+_var(--tab-bar-height)_+_var(--safe-bottom))] z-[60] flex flex-col items-center gap-2 px-4"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-background px-4 py-2 text-sm shadow-float"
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
            // 24 × 24 px at least (WCAG 2.5.8).
            className="rounded-sm p-1 text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-4" />
            <span className="sr-only">Dismiss</span>
          </button>
        </div>
      ))}
    </section>
  )
}
