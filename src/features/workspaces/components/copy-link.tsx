import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'

export function CopyLink({ label, url }: { label: string; url: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border bg-muted/40 p-3">
      <Label htmlFor="new-invite-url">{label}</Label>
      <div className="flex gap-2">
        <Input id="new-invite-url" readOnly value={url} onFocus={(e) => e.target.select()} />
        <CopyButton url={url} />
      </div>
    </div>
  )
}

export function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
    >
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  )
}
