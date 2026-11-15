import ReactMarkdown, { type Components } from 'react-markdown'

import { cn } from '#/lib/utils'

// Markdown rendering without raw HTML (D-19): react-markdown escapes HTML unless a rehype-raw plugin is added, which
// is never done here. Its default URL transform also drops javascript: and similar links. External links open in a
// new tab without giving the page a handle on this one.
const components: Components = {
  a: ({ node: _node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer nofollow" />
  ),
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        'prose prose-sm max-w-none break-words dark:prose-invert prose-pre:overflow-x-auto',
        className,
      )}
    >
      <ReactMarkdown components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  )
}
