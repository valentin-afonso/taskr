import { useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

// Screen readers do not notice a client-side navigation: this live region reads the new page title (WCAG AA,
// D-64). Only when the path changes: a filter or the task Sheet (search params) is not a new page.
export function RouteAnnouncer() {
  const router = useRouter()
  const [message, setMessage] = useState('')

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = router.subscribe('onResolved', (event) => {
      if (!event.pathChanged) return
      clearTimeout(timer)
      // The title is written by <HeadContent> once the new page has rendered.
      timer = setTimeout(() => setMessage(document.title), 100)
    })
    return () => {
      unsubscribe()
      clearTimeout(timer)
    }
  }, [router])

  return (
    <p className="sr-only" aria-live="polite" aria-atomic>
      {message}
    </p>
  )
}

// First focusable element of every page: jumps over the header to <main id="main">.
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-float focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100]"
    >
      Skip to content
    </a>
  )
}
