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
export function UserAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <Avatar size="sm" title={name} className={cn('shrink-0', className)}>
      <AvatarFallback className="font-medium">
        <span aria-hidden>{initialsOf(name)}</span>
        <span className="sr-only">{name}</span>
      </AvatarFallback>
    </Avatar>
  )
}
