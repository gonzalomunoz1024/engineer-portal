import { useEffect, useState } from 'react'

/**
 * A reader's own shelf: the pages they starred and the pages they opened last. It lives in this
 * browser, because the portal has no sign-in yet; nothing about it is sent to the server.
 */
export interface ShelfItem {
  id: string
  title: string
  spaceName: string
  spaceSlug: string
  slug: string
  /** when it was starred or last opened */
  at: number
}

const FAVOURITES = 'portal.favourites'
const RECENT = 'portal.recent'
const CHANGED = 'portal:shelf'
export const MAX_RECENT = 8

/** The list with this visit at the front, each page once, no longer than `max`. */
export function withVisit(list: ShelfItem[], item: ShelfItem, max = MAX_RECENT): ShelfItem[] {
  return [item, ...list.filter((x) => x.id !== item.id)].slice(0, max)
}

/** The list with the page added at the front, or taken out when it was already there. */
export function toggled(list: ShelfItem[], item: ShelfItem): ShelfItem[] {
  return list.some((x) => x.id === item.id) ? list.filter((x) => x.id !== item.id) : [item, ...list]
}

/** The list with a page's title and address brought up to date, for a page that was renamed or moved. */
export function refreshed(list: ShelfItem[], item: ShelfItem): ShelfItem[] {
  return list.map((x) => (x.id === item.id ? { ...item, at: x.at } : x))
}

function read(key: string): ShelfItem[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => x && typeof x.id === 'string' && typeof x.slug === 'string') : []
  } catch {
    return []
  }
}

function write(key: string, list: ShelfItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    /* a full or blocked store only means the shelf is not kept */
  }
  window.dispatchEvent(new Event(CHANGED))
}

export const favourites = () => read(FAVOURITES)
export const recents = () => read(RECENT)
export const isFavourite = (id: string) => favourites().some((x) => x.id === id)

export function toggleFavourite(item: ShelfItem): boolean {
  const next = toggled(favourites(), item)
  write(FAVOURITES, next)
  return next.some((x) => x.id === item.id)
}

/** A page was opened: it goes to the front of "recently viewed", and a starred copy learns its new name. */
export function visited(item: ShelfItem) {
  const favs = favourites()
  if (favs.some((x) => x.id === item.id)) write(FAVOURITES, refreshed(favs, item))
  write(RECENT, withVisit(recents(), item))
}

/** Drops pages that no longer exist, so the shelf never offers a dead link. */
export function keepOnly(existing: Set<string>) {
  const favs = favourites()
  const recent = recents()
  const keptFavs = favs.filter((x) => existing.has(x.id))
  const keptRecent = recent.filter((x) => existing.has(x.id))
  if (keptFavs.length !== favs.length) write(FAVOURITES, keptFavs)
  if (keptRecent.length !== recent.length) write(RECENT, keptRecent)
}

/** The shelf, kept in step with changes made in this tab or another one. */
export function useShelf(): { favourites: ShelfItem[]; recents: ShelfItem[] } {
  const [, tick] = useState(0)
  useEffect(() => {
    const on = () => tick((n) => n + 1)
    window.addEventListener(CHANGED, on)
    window.addEventListener('storage', on)
    return () => {
      window.removeEventListener(CHANGED, on)
      window.removeEventListener('storage', on)
    }
  }, [])
  return { favourites: favourites(), recents: recents() }
}
