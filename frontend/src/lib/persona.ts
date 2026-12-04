const KEY = 'portal-persona'

/** The reader's chosen space, remembered on this device only. */
export const persona = {
  get: () => localStorage.getItem(KEY) ?? undefined,
  set: (slug: string) => localStorage.setItem(KEY, slug),
  clear: () => localStorage.removeItem(KEY),
}
