import { colorDotClass } from '#/lib/colors'
import { cn } from '#/lib/utils'

export function ColorDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-full', colorDotClass(color), className)}
    />
  )
}
