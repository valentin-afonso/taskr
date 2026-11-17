import type { ReactNode } from 'react'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet'

// Side panel of the versions page (2026-11-17): the notes, target date and rename forms open here, one at a time.
export function VersionSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="gap-1 border-b pr-12">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  )
}

// Actions of a form in the Sheet, pinned to its bottom edge.
export function VersionSheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 mt-auto flex flex-wrap justify-end gap-2 border-t p-4">{children}</div>
  )
}
