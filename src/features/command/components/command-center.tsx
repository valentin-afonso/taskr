import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { toast } from '#/components/toast'
import { isPaletteKey, resolveShortcut, sequenceTimeout } from '#/features/command/command.rules'
import {
  type CommandContext,
  CommandPalette,
  tasksSearchFor,
} from '#/features/command/components/command-palette'
import {
  setCommandLayer,
  toggleCommandPalette,
  useCommandLayer,
} from '#/features/command/components/command-store'
import { ShortcutsHelp } from '#/features/command/components/shortcuts-help'
import { can } from '#/features/projects/project.rules'

// Fields where letters are text, not shortcuts.
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(
      target.type,
    )
  }
  return false
}

// An open dialog, Sheet or menu has the keyboard: single-key shortcuts wait until it is closed.
function layerOpen(): boolean {
  return (
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]',
    ) !== null
  )
}

// Command palette, shortcuts help and global keyboard shortcuts (D-27, D-64), for every signed-in page.
export function CommandCenter({ context }: { context: CommandContext }) {
  const navigate = useNavigate()
  const layer = useCommandLayer()
  // The listener is added once; it reads the current page through this ref.
  const latest = useRef({ context, navigate })
  latest.current = { context, navigate }

  useEffect(() => {
    let pending: 'g' | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      const input = {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
      }
      // ⌘K / Ctrl+K works everywhere, fields included, and closes the palette when it is open.
      if (isPaletteKey(input)) {
        event.preventDefault()
        pending = null
        toggleCommandPalette()
        return
      }
      if (isTypingTarget(event.target) || layerOpen()) {
        pending = null
        return
      }

      const result = resolveShortcut(input, pending)
      pending = null
      clearTimeout(timer)
      if (result.type === 'none') return
      event.preventDefault()

      const { context: ctx, navigate: go } = latest.current
      switch (result.type) {
        case 'pending':
          pending = 'g'
          timer = setTimeout(() => {
            pending = null
          }, sequenceTimeout)
          return
        case 'palette':
        case 'search':
          setCommandLayer('palette')
          return
        case 'help':
          setCommandLayer('help')
          return
        case 'create': {
          if (!ctx.workspace || !ctx.project) {
            toast('Open a project to create a task.')
            return
          }
          if (!can(ctx.project.myRole, 'task.create')) {
            toast('You cannot create tasks in this project.')
            return
          }
          // The form opens in a Sheet: while it is open, layerOpen() above already ignores "C".
          void go({
            to: '/w/$workspace/p/$project/tasks',
            params: { workspace: ctx.workspace.slug, project: ctx.project.key },
            search: { ...ctx.tasksSearch, task: undefined, new: true },
          })
          return
        }
        case 'my-tasks':
          if (!ctx.workspace) {
            toast('Open a workspace to see your tasks.')
            return
          }
          void go({ to: '/w/$workspace/my-tasks', params: { workspace: ctx.workspace.slug } })
          return
        case 'view':
          if (!ctx.workspace || !ctx.project) {
            toast('Open a project to switch task views.')
            return
          }
          void go({
            to: '/w/$workspace/p/$project/tasks',
            params: { workspace: ctx.workspace.slug, project: ctx.project.key },
            search: tasksSearchFor(result.view, ctx.tasksSearch),
          })
          return
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      clearTimeout(timer)
    }
  }, [])

  return (
    <>
      <CommandPalette
        open={layer === 'palette'}
        onOpenChange={(open) => setCommandLayer(open ? 'palette' : null)}
        onShowHelp={() => setCommandLayer('help')}
        context={context}
      />
      <ShortcutsHelp
        open={layer === 'help'}
        onOpenChange={(open) => setCommandLayer(open ? 'help' : null)}
      />
    </>
  )
}
