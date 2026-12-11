import { useCallback, useEffect, useState } from 'react'
import type { LearningPath, PathStep } from '../types'

/**
 * How far a reader is along a path: the steps they marked done. Kept in this browser, like the
 * ticks on a primer's steps, because the portal has no sign-in yet.
 */
const key = (pathId: string) => `portal.path.${pathId}`
const CHANGED = 'portal:path'

export function doneSteps(pathId: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(pathId)) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function markStep(pathId: string, pageId: string, done: boolean) {
  const now = doneSteps(pathId).filter((id) => id !== pageId)
  if (done) now.push(pageId)
  try {
    localStorage.setItem(key(pathId), JSON.stringify(now))
  } catch {
    /* progress is simply not kept */
  }
  window.dispatchEvent(new Event(CHANGED))
}

/** The steps a reader can open: pages still in draft are not part of the count. */
export const openSteps = (path: LearningPath): PathStep[] => path.steps.filter((s) => s.published)

/** How many of the path's steps are done, counting only steps that still exist and can be opened. */
export function progress(path: LearningPath, done: string[]): { done: number; total: number } {
  const steps = openSteps(path)
  return { done: steps.filter((s) => done.includes(s.pageId)).length, total: steps.length }
}

/** Where to go next: the first step not yet done, after `after` when given, else from the top. */
export function nextStep(path: LearningPath, done: string[], after?: string): PathStep | undefined {
  const steps = openSteps(path)
  const from = after ? steps.findIndex((s) => s.pageId === after) + 1 : 0
  return steps.slice(from).find((s) => !done.includes(s.pageId)) ?? steps.find((s) => !done.includes(s.pageId) && s.pageId !== after)
}

export function usePathProgress(pathId: string | undefined): [string[], (pageId: string, done: boolean) => void] {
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
  const set = useCallback((pageId: string, done: boolean) => pathId && markStep(pathId, pageId, done), [pathId])
  return [pathId ? doneSteps(pathId) : [], set]
}

/** The query parameter that says "I am reading this page as a step of that path". Never a page variable: those have no hyphen. */
export const ON_PATH = 'on-path'
