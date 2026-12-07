import jsonata from 'jsonata'
import type { BlockOptions, ViewType } from '../types'

/**
 * Pure helpers shared by the reader and the Studio: field paths, transforms, value formatting
 * and the shape-based view suggestion. Field paths are dot paths (a.b, a[0].b); the backend's
 * freshness guardian resolves them the same way (Shape.has).
 */

export function getPath(value: unknown, path: string | undefined): unknown {
  if (!path) return value
  const parts = path.replace(/\[(\d+)]/g, '.$1').split('.').filter(Boolean)
  let cur: unknown = value
  for (const part of parts) {
    if (cur == null) return undefined
    if (Array.isArray(cur)) {
      cur = /^\d+$/.test(part) ? cur[Number(part)] : undefined
    } else if (typeof cur === 'object') {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return cur
}

/** Runs a JSONata transform. Empty expression = the response as is. */
export async function applyTransform(expr: string | undefined, input: unknown): Promise<unknown> {
  const e = expr?.trim()
  if (!e) return input
  const result = await jsonata(e).evaluate(input)
  return normalize(result)
}

/** JSONata returns special "sequence" arrays; make them plain JSON. */
function normalize(v: unknown): unknown {
  if (v === undefined) return undefined
  return JSON.parse(JSON.stringify(v))
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

export function asRows(v: unknown): unknown[] {
  if (Array.isArray(v)) return v
  if (v == null) return []
  return [v]
}

/** Field paths available on the items of an array (or on an object), for binding pickers. */
export function fieldPaths(output: unknown, max = 60): string[] {
  const sample = Array.isArray(output) ? output.slice(0, 5) : [output]
  const out = new Set<string>()
  const walk = (v: unknown, prefix: string, depth: number) => {
    if (out.size >= max || depth > 3) return
    if (isRecord(v)) {
      for (const [k, child] of Object.entries(v)) {
        const p = prefix ? `${prefix}.${k}` : k
        if (isRecord(child)) walk(child, p, depth + 1)
        else out.add(p)
      }
    }
  }
  sample.forEach((s) => walk(s, '', 0))
  return [...out]
}

// ---- status colours -------------------------------------------------------------------------

export type Tone = 'ok' | 'warning' | 'error' | 'muted'

export function toneOf(value: unknown): Tone {
  const s = String(value ?? '').toLowerCase()
  if (/(^|[^a-z])(fail|failed|failing|down|error|critical|red|expired|denied|broken|outage|rejected|unhealthy|non.?compliant|blocked)/.test(s)) return 'error'
  if (/(retired|superseded)/.test(s)) return 'muted'
  if (/(warn|degraded|pending|provisioning|running|retrying|in.?progress|beta|canary|deprecated|^open$|slow|amber|yellow|soon|at.?risk|planned|review)/.test(s)) return 'warning'
  if (/(inactive|disabled|unknown)/.test(s)) return 'muted'
  if (/(pass|ok|healthy|up|success|approved|green|compliant|active|shipped|done|live|true|succeeded|completed|resolved|current|supported)/.test(s)) return 'ok'
  return 'muted'
}

export const TONE_VAR: Record<Tone, string> = {
  ok: 'var(--color-healthy)',
  warning: 'var(--color-warning)',
  error: 'var(--color-critical)',
  muted: 'var(--color-text-tertiary)',
}

export const TONE_BG: Record<Tone, string> = {
  ok: 'var(--color-healthy-bg)',
  warning: 'var(--color-warning-bg)',
  error: 'var(--color-critical-bg)',
  muted: 'var(--color-surface-secondary)',
}

// ---- formatting -----------------------------------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/

export function isDateLike(v: unknown): boolean {
  return typeof v === 'string' && ISO_DATE.test(v)
}

export function formatDate(v: string, withTime = false): string {
  const dateOnly = v.length === 10
  const d = new Date(dateOnly ? `${v}T12:00:00` : v)
  if (Number.isNaN(d.getTime())) return v
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    ...(withTime && !dateOnly ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
}

export function formatValue(v: unknown, format?: string): string {
  if (v == null || v === '') return '—'
  if (typeof v === 'number') {
    if (format === 'percent') return `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`
    if (format === 'duration-ms') return v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`
    return v.toLocaleString(undefined, { maximumFractionDigits: 2 })
  }
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (isDateLike(v)) return formatDate(v as string, true)
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export function humanize(key: string): string {
  const last = key.split('.').pop() ?? key
  const spaced = last.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function timeAgo(iso: string | undefined, now = Date.now()): string {
  if (!iso) return ''
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

// ---- suggestion: point the Studio at the right view -----------------------------------------

const NAME_KEYS = ['name', 'title', 'component', 'guardrail', 'label', 'id', 'key']
const STATUS_KEYS = ['status', 'state', 'health', 'outcome', 'result']
const DATE_KEYS = ['date', 'day', 'at', 'time', 'timestamp', 'createdAt', 'updatedAt', 'expiresAt', 'releasedAt', 'evaluatedAt']

function pick(item: Record<string, unknown>, keys: string[]): string | undefined {
  const lower = Object.keys(item).map((k) => [k.toLowerCase(), k] as const)
  for (const want of keys) {
    const hit = lower.find(([l]) => l === want.toLowerCase())
    if (hit && !isRecord(item[hit[1]]) && !Array.isArray(item[hit[1]])) return hit[1]
  }
  return undefined
}

export interface Suggestion {
  type: ViewType
  options: BlockOptions
  reason: string
}

/** Reads the shape of transformed data and proposes the view a person would pick. */
export function suggest(output: unknown): Suggestion[] {
  const out: Suggestion[] = []
  if (typeof output === 'string') {
    out.push({ type: output.includes('\n') ? 'code' : 'prose', options: {}, reason: 'Text' })
    return out
  }
  if (typeof output === 'number') {
    out.push({ type: 'stat', options: { bind: { value: '' } }, reason: 'A single number' })
    return out
  }
  if (Array.isArray(output) && output.length > 0 && isRecord(output[0])) {
    const item = output[0]
    const name = pick(item, NAME_KEYS)
    const status = pick(item, STATUS_KEYS)
    const date = pick(item, DATE_KEYS) ?? Object.keys(item).find((k) => isDateLike(item[k]))
    const numbers = Object.keys(item).filter((k) => typeof item[k] === 'number')
    if (name && status) out.push({ type: 'status', options: { bind: { name, status } }, reason: `Each item has a ${status}` })
    if (date && numbers.length > 0)
      out.push({
        type: 'chart',
        options: { kind: 'line', bind: { x: date, y: numbers[0], ...(numbers[1] ? { y2: numbers[1] } : {}) } },
        reason: 'Numbers over time',
      })
    if (date && name) out.push({ type: 'timeline', options: { bind: { date, title: name } }, reason: 'Items with dates' })
    const columns = Object.keys(item)
      .filter((k) => !isRecord(item[k]) && !Array.isArray(item[k]))
      .slice(0, 6)
      .map((field) => ({ field, label: humanize(field) }))
    out.push({ type: 'table', options: { columns }, reason: `${output.length} rows` })
    if (name) out.push({ type: 'list', options: { bind: { title: name } }, reason: 'A list of names' })
    return out
  }
  if (Array.isArray(output)) {
    out.push({ type: 'list', options: { bind: { title: '' } }, reason: 'A list of values' })
    return out
  }
  if (isRecord(output)) {
    const firstNumber = Object.keys(output).find((k) => typeof output[k] === 'number')
    if (firstNumber)
      out.push({
        type: 'stat',
        options: { bind: { value: firstNumber }, label: humanize(firstNumber) },
        reason: `${humanize(firstNumber)} is a number`,
      })
    out.push({ type: 'keyvalue', options: {}, reason: 'One record' })
  }
  out.push({ type: 'json', options: {}, reason: 'Anything' })
  return out
}

/** Finds the first array of objects inside a response, to offer as the transform. */
export function firstCollectionPath(body: unknown, prefix = '', depth = 0): string | undefined {
  if (depth > 3) return undefined
  if (Array.isArray(body)) return prefix || undefined
  if (!isRecord(body)) return undefined
  for (const [k, v] of Object.entries(body)) {
    if (Array.isArray(v) && v.length > 0 && isRecord(v[0])) return prefix ? `${prefix}.${k}` : k
  }
  for (const [k, v] of Object.entries(body)) {
    const p = firstCollectionPath(v, prefix ? `${prefix}.${k}` : k, depth + 1)
    if (p) return p
  }
  return undefined
}
