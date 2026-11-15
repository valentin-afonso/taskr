// Color palette of kanban columns and tags. Stored by name in the database; the classes are written out in full so
// that Tailwind finds them in the source.
export const colorNames = [
  'gray',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'indigo',
  'violet',
  'pink',
] as const

export type ColorName = (typeof colorNames)[number]

const dotClasses: Record<ColorName, string> = {
  gray: 'bg-zinc-400',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  amber: 'bg-amber-500',
  green: 'bg-green-500',
  teal: 'bg-teal-500',
  blue: 'bg-blue-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  pink: 'bg-pink-500',
}

export function isColorName(value: string): value is ColorName {
  return (colorNames as readonly string[]).includes(value)
}

// Unknown values (none expected) fall back to gray instead of breaking the page.
export function colorDotClass(color: string): string {
  return isColorName(color) ? dotClasses[color] : dotClasses.gray
}
