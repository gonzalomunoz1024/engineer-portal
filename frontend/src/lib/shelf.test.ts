import { describe, expect, it } from 'vitest'
import type { LearningPath, PathStep } from '../types'
import { nextStep, progress } from './pathProgress'
import { refreshed, toggled, withVisit, type ShelfItem } from './shelf'

const item = (id: string, title = id): ShelfItem => ({ id, title, spaceName: 'Guardrails', spaceSlug: 'guardrails', slug: id, at: 1 })

describe('the reader’s shelf', () => {
  it('puts the latest visit first, keeps each page once and stays short', () => {
    const list = withVisit([item('a'), item('b'), item('c')], item('b'), 3)
    expect(list.map((x) => x.id)).toEqual(['b', 'a', 'c'])
    expect(withVisit(list, item('d'), 3).map((x) => x.id)).toEqual(['d', 'b', 'a'])
  })
  it('stars and unstars a page', () => {
    expect(toggled([item('a')], item('b')).map((x) => x.id)).toEqual(['b', 'a'])
    expect(toggled([item('a'), item('b')], item('a')).map((x) => x.id)).toEqual(['b'])
  })
  it('learns the new name and address of a starred page, and keeps when it was starred', () => {
    const [now] = refreshed([{ ...item('a', 'Old name'), at: 42 }], { ...item('a', 'New name'), slug: 'new-name', at: 99 })
    expect(now).toMatchObject({ title: 'New name', slug: 'new-name', at: 42 })
  })
})

describe('progress along a path', () => {
  const step = (pageId: string, published = true) => ({ pageId, title: pageId, published }) as PathStep
  const path = { id: 'p', slug: 'p', title: 'P', minutes: 1, steps: [step('a'), step('draft', false), step('b'), step('c')] } as LearningPath

  it('counts only the steps a reader can open', () => {
    expect(progress(path, ['a', 'draft', 'gone'])).toEqual({ done: 1, total: 3 })
  })
  it('goes to the next step not yet done, then back to one that was skipped', () => {
    expect(nextStep(path, [])?.pageId).toBe('a')
    expect(nextStep(path, ['a'], 'a')?.pageId).toBe('b')
    expect(nextStep(path, ['b', 'c'], 'c')?.pageId).toBe('a')
    expect(nextStep(path, ['a', 'b', 'c'], 'c')).toBeUndefined()
  })
})
