import type { ReactNode } from 'react'

import { Skeleton } from '#/components/ui/skeleton'
import { cn } from '#/lib/utils'

// A skeleton stands for content that is loading (2026-11-17). Screen readers get the label, in a status; the grey
// blocks have no text, so they read nothing else. The label is absolutely positioned (sr-only): not a flex or grid
// item, it leaves the layout of `className` to the blocks.
export function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div role="status" aria-busy className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

// Lines of text: the last one is shorter, as in a paragraph.
export function TextSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders, never reordered.
          key={i}
          className={cn('h-3.5', i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  )
}

// A page whose shape is not known yet (a layout loading before its child page): a title and a few cards.
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-7 w-48" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  )
}

// The frame of a Card (components/ui/card) with a title and some lines.
export function CardSkeleton({
  lines = 3,
  className,
  children,
}: {
  lines?: number
  className?: string
  children?: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-4 rounded-lg border bg-card p-4', className)}>
      <Skeleton className="h-4 w-32" />
      {children ?? <TextSkeleton lines={lines} />}
    </div>
  )
}
