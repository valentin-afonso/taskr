import type * as React from 'react'

import { cn } from '#/lib/utils'

// Native <select> styled like the inputs: accessible and light, enough for short option lists.
export function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-9 rounded-md border border-input bg-background px-2 text-sm transition-colors outline-none hover:border-border-strong',
        'focus-visible:border-foreground',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
