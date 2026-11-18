import { useId, useState } from 'react'

import { Markdown } from '#/components/markdown'
import { Textarea } from '#/components/ui/textarea'
import { cn } from '#/lib/utils'

// Markdown textarea with a preview tab (D-19). Controlled: the parent owns the value.
export function MarkdownEditor({
  value,
  onChange,
  maxLength,
  placeholder,
  label,
  rows = 6,
  autoFocus,
}: {
  value: string
  onChange: (value: string) => void
  maxLength: number
  placeholder?: string
  label: string
  rows?: number
  autoFocus?: boolean
}) {
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const id = useId()
  const tabClass = (active: boolean) =>
    cn(
      'rounded-sm px-2 py-1 text-xs',
      active
        ? 'bg-muted font-medium text-foreground'
        : 'text-muted-foreground hover:text-foreground',
    )

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <button type="button" className={tabClass(tab === 'write')} onClick={() => setTab('write')}>
          Write
        </button>
        <button
          type="button"
          className={tabClass(tab === 'preview')}
          onClick={() => setTab('preview')}
        >
          Preview
        </button>
        <span className="ml-auto text-xs text-muted-foreground">
          Markdown · {value.length}/{maxLength}
        </span>
      </div>
      {tab === 'write' ? (
        <Textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
          rows={rows}
          autoFocus={autoFocus}
          // 16 px on phones: iOS zooms into a smaller field when it gets the focus (2026-11-18).
          className="font-mono text-base md:text-sm"
        />
      ) : (
        <div className="min-h-24 rounded-md border px-3 py-2">
          {value.trim() ? (
            <Markdown>{value}</Markdown>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to preview.</p>
          )}
        </div>
      )}
    </div>
  )
}
