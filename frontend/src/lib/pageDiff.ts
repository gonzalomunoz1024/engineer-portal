import type { Block, PageContent } from '../types'
import { isTypedTable, tableText } from './typedTable'

/** A run of words that stayed, came or went between two versions. */
export interface Part {
  text: string
  kind: 'same' | 'added' | 'removed'
}

export interface BlockChange {
  kind: 'same' | 'added' | 'removed' | 'changed'
  /** the block as it is after (or, for a removed block, as it was) */
  block: Block
  /** its words, with what came and went marked; only for a changed block */
  parts?: Part[]
  /** the words are the same, but where its data comes from or how it is shown changed */
  settingsOnly?: boolean
  /** the words are the same; only how they are set (bold, a heading, a link's target) changed */
  formatOnly?: boolean
}

export interface PageDiff {
  title?: [string, string]
  summary?: [string, string]
  /** the inputs readers can change were edited */
  inputs: boolean
  blocks: BlockChange[]
  added: number
  removed: number
  changed: number
}

const LABELS: Record<string, string> = {
  prose: 'Text', callout: 'Callout', table: 'Table', stat: 'Number', status: 'Status grid', timeline: 'Timeline',
  chart: 'Chart', list: 'List', keyvalue: 'Details', code: 'Code', json: 'Data', html: 'HTML', terminal: 'Terminal commands',
  apicall: 'Try-it API call', diagram: 'Diagram', apiref: 'API reference', shared: 'Shared block',
}

/** What to call a block in a list of changes. */
export function blockLabel(b: Block): string {
  return LABELS[b.type] ?? b.type
}

/**
 * Markdown as the words a reader sees: the marks that make text bold, a heading, a list or a link
 * are taken off, so a comparison shows changed words and not changed punctuation.
 */
export function plainWords(md: string): string {
  let fenced = false
  return md
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced
        return null
      }
      // code is shown as written: its punctuation is the content
      if (fenced) return line
      return line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s{0,3}>\s?/, '')
        .replace(/^(\s*)[-*+]\s+(\[[ xX]\]\s+)?/, '$1• ')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, (_m, alt: string) => (alt ? `[Picture: ${alt}]` : '[Picture]'))
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2')
        .replace(/(?<![\w*])[*_](?=\S)(.+?)(?<=\S)[*_](?![\w*])/g, '$1')
        .replace(/~~(.+?)~~/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*\|?\s*$/, '')
        .replace(/[ \t]+$/, '')
    })
    .filter((line) => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Markdown with the choices that mean nothing to a reader made one way: which bullet character,
 * which emphasis mark, how many blank lines. The editor writes these its own way when it saves, so
 * two texts that differ only here are the same text.
 */
function sameMarks(md: string): string {
  return md
    .replace(/[ \t]+$/gm, '')
    .replace(/^(\s*)[*+](\s+)/gm, '$1-$2')
    .replace(/__(?=\S)(.+?)(?<=\S)__/g, '**$1**')
    .replace(/(?<![\w*])_(?=\S)(.+?)(?<=\S)_(?![\w*])/g, '*$1*')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const WRITTEN = new Set(['prose', 'callout'])

/** The words of a block as a reader meets them, plus one line that says where a live view reads from. */
export function blockWords(b: Block): string {
  const lines: string[] = []
  if (b.title) lines.push(b.title)
  if (isTypedTable(b)) {
    const t = tableText(b)
    lines.push([t.columns.join(' | '), ...t.rows.map((r) => r.join(' | '))].join('\n'))
  }
  else if (b.type === 'html') lines.push((b.markdown ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<pre[^>]*\bmermaid\b[^>]*>[\s\S]*?<\/pre>/gi, ' [Diagram] ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
  else if (b.markdown) lines.push(WRITTEN.has(b.type) ? plainWords(b.markdown) : b.markdown.trim())
  if (b.query?.path) lines.push(`Live from ${b.query.method} ${b.query.path}`)
  if (b.type === 'shared') lines.push('A block shared across pages')
  if (b.type === 'apiref') lines.push('Every operation of the API, read from its OpenAPI document')
  return lines.filter(Boolean).join('\n')
}

/** Everything about a block that is not its words: the request, the transform, how it is drawn. */
function settings(b: Block): string {
  const { rows: _rows, ...options } = (b.options ?? {}) as Record<string, unknown>
  return JSON.stringify([b.type, b.query ?? null, b.transform ?? null, isTypedTable(b) ? null : options])
}

const tokens = (s: string) => s.match(/\s+|[^\s]+/g) ?? []

/** Longest common subsequence, as the pairs of positions that match. */
function matches<T>(a: T[], b: T[], same: (x: T, y: T) => boolean): [number, number][] {
  const n = a.length
  const m = b.length
  const rows: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      rows[i][j] = same(a[i], b[j]) ? rows[i + 1][j + 1] + 1 : Math.max(rows[i + 1][j], rows[i][j + 1])
  const out: [number, number][] = []
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (same(a[i], b[j])) out.push([i++, j++])
    else if (rows[i + 1][j] >= rows[i][j + 1]) i++
    else j++
  }
  return out
}

/** Two texts, word by word: what stayed, what was taken out and what was put in. */
export function diffWords(before: string, after: string): Part[] {
  if (before === after) return before ? [{ text: before, kind: 'same' }] : []
  const a = tokens(before)
  const b = tokens(after)
  // two very long texts are shown as one replaced by the other, rather than freezing the page
  if (a.length * b.length > 4_000_000) return [{ text: before, kind: 'removed' }, { text: after, kind: 'added' }]
  const parts: Part[] = []
  const push = (text: string, kind: Part['kind']) => {
    if (!text) return
    const last = parts[parts.length - 1]
    if (last?.kind === kind) last.text += text
    else parts.push({ text, kind })
  }
  let i = 0
  let j = 0
  for (const [x, y] of [...matches(a, b, (p, q) => p === q), [a.length, b.length] as [number, number]]) {
    push(a.slice(i, x).join(''), 'removed')
    push(b.slice(j, y).join(''), 'added')
    if (x < a.length) push(a[x], 'same')
    i = x + 1
    j = y + 1
  }
  return parts
}

/** What changed between two versions of a page. With no earlier version, everything is new. */
export function diffPages(before: PageContent | undefined, after: PageContent): PageDiff {
  const old = before?.blocks ?? []
  const now = after.blocks
  const blocks: BlockChange[] = []
  let i = 0
  let j = 0
  for (const [x, y] of [...matches(old, now, (p, q) => p.id === q.id), [old.length, now.length] as [number, number]]) {
    for (; i < x; i++) blocks.push({ kind: 'removed', block: old[i] })
    for (; j < y; j++) blocks.push({ kind: 'added', block: now[j] })
    if (x < old.length) {
      const was = blockWords(old[x])
      const is = blockWords(now[y])
      if (was !== is) blocks.push({ kind: 'changed', block: now[y], parts: diffWords(was, is) })
      else if (settings(old[x]) !== settings(now[y])) blocks.push({ kind: 'changed', block: now[y], settingsOnly: true })
      else if (sameMarks(old[x].markdown ?? '') !== sameMarks(now[y].markdown ?? '')) blocks.push({ kind: 'changed', block: now[y], formatOnly: true })
      else blocks.push({ kind: 'same', block: now[y] })
    }
    i = x + 1
    j = y + 1
  }
  const count = (k: BlockChange['kind']) => blocks.filter((c) => c.kind === k).length
  return {
    title: before && before.title !== after.title ? [before.title, after.title] : undefined,
    summary: before && (before.summary ?? '') !== (after.summary ?? '') ? [before.summary ?? '', after.summary ?? ''] : undefined,
    inputs: !!before && JSON.stringify(before.variables) !== JSON.stringify(after.variables),
    blocks,
    added: count('added'),
    removed: count('removed'),
    changed: count('changed'),
  }
}

/** True when the two versions read the same. */
export function unchanged(d: PageDiff): boolean {
  return !d.title && !d.summary && !d.inputs && d.added + d.removed + d.changed === 0
}

/** One line for the top of a comparison: "2 blocks changed, 1 added". */
export function summarize(d: PageDiff): string {
  if (unchanged(d)) return 'Nothing changed'
  const bits: string[] = []
  const blocks = (n: number) => `${n} ${n === 1 ? 'block' : 'blocks'}`
  if (d.changed) bits.push(`${blocks(d.changed)} changed`)
  if (d.added) bits.push(`${d.changed ? d.added : blocks(d.added)} added`)
  if (d.removed) bits.push(`${d.changed || d.added ? d.removed : blocks(d.removed)} removed`)
  if (d.title) bits.push('new title')
  if (d.summary) bits.push('new summary')
  if (d.inputs) bits.push('reader inputs changed')
  const line = bits.join(', ')
  return line.charAt(0).toUpperCase() + line.slice(1)
}
