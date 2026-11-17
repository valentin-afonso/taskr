import { useEffect, useRef, useState } from 'react'

import { loadingDelayMs, loadingMinMs } from '#/lib/loading'

// True once `active` has lasted `delay` ms, then until `active` ends and the indicator has been shown `min` ms
// (see lib/loading.ts). False on the server and at hydration: a load is never slow before the page is interactive.
export function useDelayedLoading(
  active: boolean,
  { delay = loadingDelayMs, min = loadingMinMs }: { delay?: number; min?: number } = {},
) {
  const [shown, setShown] = useState(false)
  const shownAt = useRef(0)

  useEffect(() => {
    if (active && !shown) {
      const timer = setTimeout(() => {
        shownAt.current = Date.now()
        setShown(true)
      }, delay)
      return () => clearTimeout(timer)
    }
    if (!active && shown) {
      const timer = setTimeout(() => setShown(false), shownAt.current + min - Date.now())
      return () => clearTimeout(timer)
    }
  }, [active, shown, delay, min])

  return shown
}
