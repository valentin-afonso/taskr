import { useState } from 'react'

import { Markdown } from '#/components/markdown'
import { MarkdownEditor } from '#/components/markdown-editor'
import { Button } from '#/components/ui/button'

// Task description in Markdown (D-19): rendered, or edited with a preview.
export function TaskDescription({
  description,
  disabled,
  pending,
  onSave,
}: {
  description: string
  disabled: boolean
  pending: boolean
  onSave: (description: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft !== null) {
    return (
      <div className="flex flex-col gap-2">
        <MarkdownEditor
          label="Description"
          value={draft}
          onChange={setDraft}
          maxLength={20_000}
          rows={10}
          autoFocus
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={pending}
            onClick={async () => {
              if (await onSave(draft)) setDraft(null)
            }}
          >
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {description ? (
        <Markdown>{description}</Markdown>
      ) : (
        <p className="text-sm text-muted-foreground">No description.</p>
      )}
      {disabled ? null : (
        <div>
          <Button size="sm" variant="outline" onClick={() => setDraft(description)}>
            {description ? 'Edit description' : 'Add a description'}
          </Button>
        </div>
      )}
    </div>
  )
}
