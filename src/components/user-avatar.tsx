import { Avatar, AvatarFallback } from '#/components/ui/avatar'
import { cn } from '#/lib/utils'

// Initials of a name: "Ada Lovelace" → "AL", "ada" → "A".
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words
  return letters.map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
}

// A person, shown by their initials (there are no profile pictures in v1). The name is read by screen readers and
// shown on hover.
// `size` other than 'sm' lets `fallbackClassName` set the size of the initials (large avatar of the profile page).
export function UserAvatar({
  name,
  className,
  size = 'sm',
  fallbackClassName,
}: {
  name: string
  className?: string
  size?: 'sm' | 'default' | 'lg'
  fallbackClassName?: string
}) {
  return (
    <Avatar size={size} title={name} className={cn('shrink-0', className)}>
      <AvatarFallback className={cn('font-medium', fallbackClassName)}>
        <span aria-hidden>{initialsOf(name)}</span>
        <span className="sr-only">{name}</span>
      </AvatarFallback>
    </Avatar>
  )
}
