// A date and time in the viewer's locale and time zone. The server renders it in its own time zone, so the text
// can differ at hydration: the browser's value wins, without a hydration warning.
export function DateTime({
  value,
  dateOnly = false,
}: {
  value: Date | string
  dateOnly?: boolean
}) {
  const date = typeof value === 'string' ? new Date(value) : value
  return (
    <time dateTime={date.toISOString()} title={date.toLocaleString()} suppressHydrationWarning>
      {dateOnly
        ? date.toLocaleDateString(undefined, { dateStyle: 'medium' })
        : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  )
}
