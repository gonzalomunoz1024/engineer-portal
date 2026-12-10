/** The search shortcut as this person's keyboard shows it. */
export function searchShortcut(): string {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)
  return mac ? '⌘K' : 'Ctrl K'
}
