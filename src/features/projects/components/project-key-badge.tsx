import { cn } from '#/lib/utils'

export function ProjectKeyBadge({
  projectKey,
  className,
}: {
  projectKey: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-1.5 py-px font-mono text-xs font-medium',
        className,
      )}
    >
      {projectKey}
    </span>
  )
}

// The project's version (O-11 / D-50): latest release, if any.
export function VersionBadge({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center rounded-sm border px-1.5 py-px font-mono text-xs text-muted-foreground">
      v{name}
    </span>
  )
}
