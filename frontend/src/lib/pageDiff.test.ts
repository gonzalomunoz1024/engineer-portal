import { describe, expect, it } from 'vitest'
import type { Block, PageContent } from '../types'
import { blockWords, diffPages, diffWords, plainWords, summarize, unchanged } from './pageDiff'

const page = (blocks: Block[], more: Partial<PageContent> = {}): PageContent => ({ title: 'T', variables: [], blocks, ...more })
const text = (id: string, markdown: string): Block => ({ id, type: 'prose', markdown })

describe('diffWords', () => {
  it('marks only the words that came and went', () => {
    expect(diffWords('Ask the platform team first', 'Ask the security team first')).toEqual([
      { text: 'Ask the ', kind: 'same' },
      { text: 'platform', kind: 'removed' },
      { text: 'security', kind: 'added' },
      { text: ' team first', kind: 'same' },
    ])
  })
  it('handles nothing before, nothing after and no change', () => {
    expect(diffWords('', 'New words')).toEqual([{ text: 'New words', kind: 'added' }])
    expect(diffWords('Old words', '')).toEqual([{ text: 'Old words', kind: 'removed' }])
    expect(diffWords('Same', 'Same')).toEqual([{ text: 'Same', kind: 'same' }])
    expect(diffWords('', '')).toEqual([])
  })
})

describe('diffPages', () => {
  it('follows blocks by id, so a moved-in block is added and not a rewrite of its neighbour', () => {
    const before = page([text('a', 'One'), text('b', 'Two'), text('c', 'Three')])
    const after = page([text('a', 'One'), text('new', 'Between'), text('b', 'Two, changed')])
    const d = diffPages(before, after)
    expect(d.blocks.map((c) => `${c.kind}:${c.block.id}`)).toEqual(['same:a', 'added:new', 'changed:b', 'removed:c'])
    expect([d.added, d.changed, d.removed]).toEqual([1, 1, 1])
    expect(summarize(d)).toBe('1 block changed, 1 added, 1 removed')
  })
  it('tells a change of words from a change of settings', () => {
    const live = (path: string): Block => ({ id: 'v', type: 'table', title: 'Suites', query: { connectionId: 'demo', method: 'GET', path }, options: { columns: [] } })
    const shown = diffPages(page([live('/suites')]), page([{ ...live('/suites'), transform: 'items' }]))
    expect(shown.blocks[0]).toMatchObject({ kind: 'changed', settingsOnly: true })
    const asked = diffPages(page([live('/suites')]), page([live('/suites/all')]))
    expect(asked.blocks[0].parts?.some((p) => p.kind === 'added')).toBe(true)
  })
  it('notices a new title, summary and reader inputs', () => {
    const d = diffPages(page([], { summary: 'Old' }), page([], { title: 'New', summary: 'New', variables: [{ name: 'env' }] }))
    expect(d.title).toEqual(['T', 'New'])
    expect(d.summary).toEqual(['Old', 'New'])
    expect(d.inputs).toBe(true)
    expect(summarize(d)).toBe('New title, new summary, reader inputs changed')
  })
  it('calls the first version all new, and two equal versions unchanged', () => {
    const first = diffPages(undefined, page([text('a', 'One'), text('b', 'Two')]))
    expect(summarize(first)).toBe('2 blocks added')
    const same = diffPages(page([text('a', 'One')]), page([text('a', 'One')]))
    expect(unchanged(same)).toBe(true)
    expect(summarize(same)).toBe('Nothing changed')
  })
})

describe('plainWords', () => {
  it('shows a reader’s words, not the marks of Markdown', () => {
    expect(plainWords('## A **suite** is a _named_ set\n\n- [x] `Baseline` first\n- see [the list](/s/guardrails/build-suites)\n\n> Careful with snake_case_names and 2 * 3 * 4'))
      .toBe('A suite is a named set\n\n• Baseline first\n• see the list\n\nCareful with snake_case_names and 2 * 3 * 4')
    expect(plainWords('Before\n```rego\ndeny contains msg if { **x** }\n```\nAfter ![a chart](x.png)')).toBe('Before\ndeny contains msg if { **x** }\nAfter [Picture: a chart]')
  })
  it('lets a change of formatting alone be told from a change of words', () => {
    const d = diffPages(page([text('a', 'A suite is a set')]), page([text('a', 'A **suite** is a set')]))
    expect(d.blocks[0]).toMatchObject({ kind: 'changed', formatOnly: true })
    expect(d.blocks[0].parts).toBeUndefined()
  })
  it('does not call the editor’s own way of writing Markdown a change', () => {
    const d = diffPages(page([text('a', '* One\n* __Two__ and _three_\n\n\n\nEnd')]), page([text('a', '- One  \n- **Two** and *three*\n\nEnd\n\n')]))
    expect(unchanged(d)).toBe(true)
  })
})

describe('blockWords', () => {
  it('reads a typed table, an HTML page and a shared block as words', () => {
    expect(blockWords({ id: 't', type: 'table', options: { columns: [{ field: 'c1', label: 'Team' }], rows: [{ c1: 'Platform' }] } })).toBe('Team\nPlatform')
    expect(blockWords({ id: 'h', type: 'html', markdown: '<style>p{}</style><p>Hello <b>there</b></p><script>x()</script>' })).toBe('Hello there')
    expect(blockWords({ id: 's', type: 'shared', options: { sharedId: 'x' } })).toBe('A block shared across pages')
  })
})
