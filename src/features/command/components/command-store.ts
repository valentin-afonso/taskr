import { useSyncExternalStore } from 'react'

// Which layer of the command center is open: the palette (⌘K, "/", the header button) or the shortcuts help
// ("?"). A module-level store, so that any component (the header button) can open it without a provider. It only
// changes in event handlers in the browser, so it stays closed on the server.
export type CommandLayer = 'palette' | 'help' | null

let layer: CommandLayer = null
const listeners = new Set<() => void>()

export function setCommandLayer(next: CommandLayer) {
  if (next === layer) return
  layer = next
  for (const listener of listeners) listener()
}

export const openCommandPalette = () => setCommandLayer('palette')

// ⌘K / Ctrl+K: opens the palette, or closes it when it is open.
export const toggleCommandPalette = () => setCommandLayer(layer === 'palette' ? null : 'palette')

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCommandLayer(): CommandLayer {
  return useSyncExternalStore(
    subscribe,
    () => layer,
    () => null,
  )
}
