import type * as React from 'react'

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'

export type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean }
export type SelectOptionGroup = { label: string; options: SelectOption[] }

const isGroup = (o: SelectOption | SelectOptionGroup): o is SelectOptionGroup => 'options' in o

// A styled select (Radix) for forms and filters, fed with a list of options. It works controlled (`value` +
// `onValueChange`) or in a form (`name` + `defaultValue`: Radix keeps a hidden native select that is submitted, reset
// and validated with `required`). An option with the value '' is the "none" choice (Unassigned, All statuses…): Radix
// shows it through the placeholder, so its label is the default placeholder.
export function SelectField({
  options,
  placeholder,
  id,
  'aria-label': ariaLabel,
  className,
  size,
  ...root
}: Omit<React.ComponentProps<typeof Select>, 'children'> & {
  options: (SelectOption | SelectOptionGroup)[]
  placeholder?: React.ReactNode
  id?: string
  'aria-label'?: string
  className?: string
  size?: 'sm' | 'default'
}) {
  const empty = options.find((o): o is SelectOption => !isGroup(o) && o.value === '')
  const item = (o: SelectOption) => (
    <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
      {o.label}
    </SelectItem>
  )

  return (
    <Select {...root}>
      <SelectTrigger id={id} aria-label={ariaLabel} size={size} className={className}>
        <SelectValue placeholder={placeholder ?? empty?.label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o, index) =>
          isGroup(o) ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: two groups may share a label; the list is static.
            <SelectGroup key={`group-${index}`}>
              <SelectLabel>{o.label}</SelectLabel>
              {o.options.map(item)}
            </SelectGroup>
          ) : (
            item(o)
          ),
        )}
      </SelectContent>
    </Select>
  )
}
