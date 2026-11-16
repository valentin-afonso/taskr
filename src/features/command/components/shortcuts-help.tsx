import { Kbd } from '#/components/kbd'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { shortcuts } from '#/features/command/command.rules'

// "?" (D-64): the list of keyboard shortcuts.
export function ShortcutsHelp({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Single keys are off while you type in a field or while a window is open.
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y text-sm">
          {shortcuts.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-4 py-2">
              <dt>{s.label}</dt>
              <dd>
                <Kbd keys={s.keys} sequence={s.sequence} />
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
