import { Avatar, AvatarFallback } from '#/components/ui/avatar'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '#/components/ui/hover-card'
import { initialsOf } from '#/components/user-avatar'

// A person shown by their initials; hovering or focusing the avatar shows their name and email. Screen readers read
// both from the trigger itself, since a hover card is not announced.
export function UserHoverCard({ name, email }: { name: string; email: string }) {
  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className="rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <Avatar size="sm">
            <AvatarFallback>
              <span aria-hidden>{initialsOf(name)}</span>
            </AvatarFallback>
          </Avatar>
          <span className="sr-only">
            {name} ({email})
          </span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent align="start" className="flex w-auto max-w-72 items-center gap-3 p-3">
        <Avatar>
          <AvatarFallback>
            <span aria-hidden>{initialsOf(name)}</span>
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{name}</span>
          <span className="truncate text-xs text-muted-foreground">{email}</span>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
