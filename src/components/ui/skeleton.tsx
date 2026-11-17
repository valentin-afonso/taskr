import { cn } from '#/lib/utils'

// shadcn Skeleton, monochrome (D-66): the grey of the muted surfaces. The pulse stops under reduced motion (the
// global rule of styles.css ends every animation at once).
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-sm bg-muted', className)}
      {...props}
    />
  )
}

export { Skeleton }
