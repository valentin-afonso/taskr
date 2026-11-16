import { Fragment, useSyncExternalStore } from 'react'

import { cn } from '#/lib/utils'

const noSubscription = () => () => {}

// ⌘ on Apple devices, Ctrl elsewhere. "Ctrl" during SSR and hydration, then the real value.
export function useIsApple(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent),
    () => false,
  )
}

// A key combination (['Mod', 'K']: pressed together) or a sequence (['G', 'L'] with `sequence`: one after the
// other, written "G then L").
export function Kbd({
  keys,
  sequence = false,
  className,
}: {
  keys: readonly string[]
  sequence?: boolean
  className?: string
}) {
  const apple = useIsApple()
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {keys.map((key, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of keys, which may repeat (G then G).
        <Fragment key={i}>
          {i > 0 && sequence ? <span className="text-xs text-muted-foreground">then</span> : null}
          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-b-2 bg-background px-1 font-sans text-2xs font-medium text-foreground">
            {key === 'Mod' ? (apple ? '⌘' : 'Ctrl') : key}
          </kbd>
        </Fragment>
      ))}
    </span>
  )
}
