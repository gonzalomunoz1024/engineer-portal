import { ApiCall } from './ApiCall'
import { HtmlFrame } from './HtmlFrame'
import { Terminal } from './Terminal'
import { ApiReferenceView } from './ApiReference'
import { Diagram, drawFences } from './Diagram'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTermMarks } from '../components/Glossary'
import { useIsDark } from '../hooks/useIsDark'
import { cx } from '../lib/cx'
import { highlight } from '../lib/highlight'
import {
  TONE_BG,
  TONE_VAR,
  asRows,
  formatDate,
  formatValue,
  getPath,
  humanize,
  isDateLike,
  isRecord,
  toneOf,
} from '../lib/data'
import { renderInline, renderMarkdown } from '../lib/markdown'
import { isTypedTable, typedRows } from '../lib/typedTable'
import type { Block } from '../types'
import { JsonTree } from '../components/JsonTree'
import { Icon } from '../components/ui/Icons'

interface ViewProps {
  block: Block
  data: unknown
  vars: Record<string, string>
  /** lets a "Try it" call fill reader inputs for the next steps */
  onVars?: (v: Record<string, string>) => void
  /** set on a published page, where requests run by block id */
  pageId?: string
}

const bind = (b: Block, slot: string) => b.options?.bind?.[slot]
const opt = <T,>(b: Block, key: string, fallback: T): T => (b.options?.[key] as T | undefined) ?? fallback

/** Draws one block with its (already transformed) data. Unknown types fall back to JSON. */
export function ViewRenderer({ block, data, vars, onVars, pageId }: ViewProps) {
  switch (block.type) {
    case 'prose':
      return <Prose md={block.markdown ?? ''} data={data} vars={vars} />
    case 'callout':
      return <Callout block={block} data={data} vars={vars} />
    case 'stat':
      return <Stat block={block} data={data} />
    case 'table':
      return <Table block={block} data={data} />
    case 'status':
      return <StatusGrid block={block} data={data} />
    case 'timeline':
      return <Timeline block={block} data={data} />
    case 'chart':
      return <Chart block={block} data={data} />
    case 'list':
      return <List block={block} data={data} />
    case 'keyvalue':
      return <KeyValue data={data} />
    case 'code':
      return <Code block={block} data={data} />
    case 'terminal':
      return <Terminal block={block} vars={vars} />
    case 'apicall':
      return <ApiCall block={block} vars={vars} onVars={onVars} pageId={pageId} />
    case 'diagram':
      return <Diagram source={block.markdown ?? ''} />
    case 'apiref':
      return <ApiReferenceView connectionId={opt(block, 'connectionId', '') as string} pageId={pageId} />
    case 'html':
      return block.markdown?.trim() ? <HtmlFrame html={block.markdown} vars={vars} title={block.title} pageId={pageId} /> : null
    default:
      return <JsonTree value={data} className="rounded-lg bg-surface-secondary p-4" />
  }
}

export function Prose({ md, data, vars }: { md: string; data?: unknown; vars?: Record<string, string> }) {
  const html = useMemo(() => renderMarkdown(md, data, vars), [md, data, vars])
  const ref = useRef<HTMLDivElement>(null)
  const dark = useIsDark()
  const terms = useTermMarks()
  // after the words are on the page: draw any diagram written as a mermaid fence, and underline
  // the glossary's words (both live inside this element, which React leaves alone until html changes)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (html.includes('data-mermaid') || el.querySelector('[data-mermaid-source]')) drawFences(el)
    terms?.mark(el)
  }, [html, dark, terms])
  return <div ref={ref} className="prose-portal" dangerouslySetInnerHTML={{ __html: html }} />
}

function Callout({ block, data, vars }: ViewProps) {
  const tone = opt(block, 'tone', 'info') as string
  const color =
    tone === 'success' ? 'healthy' : tone === 'warning' ? 'warning' : tone === 'critical' ? 'critical' : 'neutral'
  const icon = tone === 'warning' || tone === 'critical' ? 'warning' : tone === 'success' ? 'check' : 'info'
  return (
    <div
      className="flex gap-3 rounded-lg px-4 py-3.5"
      style={{ background: `var(--color-${color}-bg)` }}
    >
      <Icon name={icon} size={20} className="mt-0.5 shrink-0" strokeWidth={1.8} />
      <div className="min-w-0 flex-1 text-[15px] [&_.prose-portal]:text-[15px]">
        <Prose md={block.markdown ?? ''} data={data} vars={vars} />
      </div>
    </div>
  )
}

function Stat({ block, data }: { block: Block; data: unknown }) {
  const valuePath = bind(block, 'value')
  const value = valuePath === undefined || valuePath === '' ? data : getPath(data, valuePath)
  const label = bind(block, 'label') ? getPath(data, bind(block, 'label')) : opt(block, 'label', '')
  const caption = bind(block, 'caption') ? getPath(data, bind(block, 'caption')) : undefined
  const format = opt<string | undefined>(block, 'format', undefined)
  return (
    <div className="py-1">
      <div className="text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
        {formatValue(isRecord(value) ? undefined : value, format)}
      </div>
      {label ? <div className="mt-2 text-subheadline text-secondary">{String(label)}</div> : null}
      {caption != null ? <div className="mt-0.5 text-footnote text-tertiary">{formatValue(caption)}</div> : null}
    </div>
  )
}

const STATUS_LIKE = /status|state|result|outcome|health/i
/** a typed cell reads as plain words: nothing markdown would change */
const PLAIN = /^[^*_`[\]<>~]{1,32}$/

function Table({ block, data }: { block: Block; data: unknown }) {
  // a typed table carries its own rows; a live one is filled by its request
  const typed = isTypedTable(block)
  const rows = typed ? typedRows(block) : asRows(data)
  const columns =
    block.options?.columns && block.options.columns.length > 0
      ? block.options.columns
      : isRecord(rows[0])
        ? Object.keys(rows[0]).slice(0, 6).map((field) => ({ field, label: humanize(field) }))
        : [{ field: '', label: 'Value' }]
  const [showAll, setShowAll] = useState(false)
  const limit = 12
  const visible = showAll ? rows : rows.slice(0, limit)
  if (rows.length === 0) return <Empty text="No rows" />
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.field || c.label}
                className="whitespace-nowrap border-b border-stroke-light px-3 pb-2 text-left text-caption font-medium uppercase tracking-wide text-tertiary"
              >
                {c.label || (typed ? '' : humanize(c.field))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, i) => (
            <tr key={i} className="border-b border-stroke-light/70 last:border-0 hover:bg-surface-tertiary">
              {columns.map((c) => {
                const v = c.field ? getPath(row, c.field) : row
                // a typed column is known by its heading; a live one by the field it reads
                const statusLike = STATUS_LIKE.test(typed ? c.label : c.field)
                return (
                  <td key={c.field || c.label} className="px-3 py-2.5 align-top">
                    {typed ? <TypedCell text={String(v ?? '')} pill={statusLike} /> : statusLike && v != null ? <Pill value={v} /> : formatValue(v)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button
          className="mt-2 px-3 text-footnote font-medium text-accent hover:underline"
          onClick={() => setShowAll((s) => !s)}
        >
          {showAll ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}

/** What someone typed into a cell: a status word gets its pill, and a link or bold text is kept. */
function TypedCell({ text, pill }: { text: string; pill: boolean }) {
  const html = useMemo(() => (PLAIN.test(text) || !text ? undefined : renderInline(text)), [text])
  if (!text) return null
  if (html === undefined) return pill ? <Pill value={text} /> : <>{text}</>
  return <span className="cell-text" dangerouslySetInnerHTML={{ __html: html }} />
}

export function Pill({ value }: { value: unknown }) {
  const tone = toneOf(value)
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-caption font-medium"
      style={{ background: TONE_BG[tone], color: tone === 'muted' ? 'var(--color-text-secondary)' : TONE_VAR[tone] }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE_VAR[tone] }} />
      {String(value)}
    </span>
  )
}

function StatusGrid({ block, data }: { block: Block; data: unknown }) {
  const rows = asRows(data)
  const suffix = opt(block, 'detailSuffix', '')
  if (rows.length === 0) return <Empty text="Nothing to show" />
  const counts = { ok: 0, warning: 0, error: 0, muted: 0 }
  rows.forEach((r) => counts[toneOf(getPath(r, bind(block, 'status')))]++)
  return (
    <div>
      <div className="mb-3 flex gap-4 text-footnote text-secondary">
        {counts.error > 0 && <Count tone="error" n={counts.error} label="failing" />}
        {counts.warning > 0 && <Count tone="warning" n={counts.warning} label="need attention" />}
        <Count tone="ok" n={counts.ok} label="healthy" />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map((r, i) => {
          const status = getPath(r, bind(block, 'status'))
          const tone = toneOf(status)
          const detail = bind(block, 'detail') ? getPath(r, bind(block, 'detail')) : undefined
          return (
            <div key={i} className="flex items-start gap-3 rounded-lg bg-surface-secondary px-3.5 py-3">
              <span
                className={cx('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', tone === 'error' && 'animate-pulse-subtle')}
                style={{ background: TONE_VAR[tone] }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-medium">{formatValue(getPath(r, bind(block, 'name')))}</span>
                  <span className="shrink-0 text-caption" style={{ color: TONE_VAR[tone] }}>
                    {formatValue(status)}
                  </span>
                </div>
                {detail != null && (
                  <div className="mt-0.5 line-clamp-2 text-footnote text-secondary">
                    {formatValue(detail)}
                    {suffix}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Count({ tone, n, label }: { tone: 'ok' | 'warning' | 'error'; n: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: TONE_VAR[tone] }} />
      <span className="font-medium text-primary tabular-nums">{n}</span> {label}
    </span>
  )
}

function Timeline({ block, data }: { block: Block; data: unknown }) {
  const rows = asRows(data)
  if (rows.length === 0) return <Empty text="Nothing scheduled" />
  const today = new Date().toISOString().slice(0, 10)
  const dated = rows.map((r) => ({ r, date: String(getPath(r, bind(block, 'date')) ?? '') }))
  const ascending = dated.length < 2 || dated[0].date <= dated[dated.length - 1].date
  let todayShown = false
  return (
    <ol className="relative ml-[7.5rem] border-l border-stroke">
      {dated.map(({ r, date }, i) => {
        const past = date.slice(0, 10) < today
        const showToday =
          !todayShown && (ascending ? date.slice(0, 10) >= today : date.slice(0, 10) <= today) && i > 0
        if (showToday) todayShown = true
        const kind = bind(block, 'kind') ? getPath(r, bind(block, 'kind')) : undefined
        const detail = bind(block, 'detail') ? getPath(r, bind(block, 'detail')) : undefined
        return (
          <li key={i} className="relative pb-5 pl-6 last:pb-0">
            {showToday && (
              <div className="absolute -top-3 -left-[7.5rem] flex w-[calc(100%+7.5rem)] items-center gap-2">
                <span className="w-[6.6rem] text-right text-caption font-semibold text-accent">Today</span>
                <span className="h-px flex-1 bg-accent/60" />
              </div>
            )}
            <span className="absolute -left-[7.5rem] top-0.5 w-[6.6rem] text-right text-footnote tabular-nums text-tertiary">
              {isDateLike(date) ? formatDate(date) : date}
            </span>
            <span
              className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full border-2 border-surface"
              style={{ background: past ? 'var(--color-text-tertiary)' : 'var(--color-neutral)' }}
            />
            <div className={cx('flex flex-wrap items-center gap-2', past && 'opacity-70')}>
              <span className="text-[15px] font-medium">{formatValue(getPath(r, bind(block, 'title')))}</span>
              {kind != null && <Pill value={kind} />}
            </div>
            {detail != null && <div className="mt-0.5 text-footnote text-secondary">{formatValue(detail)}</div>}
          </li>
        )
      })}
    </ol>
  )
}

function Chart({ block, data }: { block: Block; data: unknown }) {
  const rows = asRows(data)
  const kind = opt(block, 'kind', 'line') as string
  const labels = opt<Record<string, string>>(block, 'labels', {})
  const xs = rows.map((r) => getPath(r, bind(block, 'x')))
  const series = (['y', 'y2'] as const)
    .filter((k) => bind(block, k))
    .map((k, i) => ({
      key: k,
      label: labels[k] ?? humanize(bind(block, k)!),
      color: i === 0 ? 'var(--color-neutral)' : 'var(--color-critical)',
      values: rows.map((r) => Number(getPath(r, bind(block, k))) || 0),
    }))
  const [hover, setHover] = useState<number | null>(null)
  if (rows.length === 0 || series.length === 0) return <Empty text="Bind X and a value to draw the chart" />

  const W = 640, H = 220, padL = 40, padB = 26, padT = 10
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const nice = niceMax(max)
  const n = rows.length
  const step = (W - padL) / n
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice)
  const xMid = (i: number) => padL + step * i + step / 2
  const ticks = [0, nice / 2, nice]
  const labelEvery = Math.ceil(n / 7)

  return (
    <div className="relative">
      <div className="mb-2 flex gap-4 text-footnote text-secondary">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--color-border-light)" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-text-tertiary)">
              {compact(t)}
            </text>
          </g>
        ))}
        {kind === 'bar'
          ? series.map((s, si) =>
              s.values.map((v, i) => {
                const bw = (step * 0.7) / series.length
                const x = padL + step * i + step * 0.15 + bw * si
                return (
                  <rect key={`${s.key}${i}`} x={x} y={y(v)} width={Math.max(1, bw - 1)} height={y(0) - y(v)} rx="2"
                    fill={s.color} opacity={hover === null || hover === i ? 0.9 : 0.35} />
                )
              }),
            )
          : series.map((s) => (
              <g key={s.key}>
                <polyline fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round"
                  points={s.values.map((v, i) => `${xMid(i)},${y(v)}`).join(' ')} />
                {hover !== null && <circle cx={xMid(hover)} cy={y(s.values[hover])} r="4" fill={s.color} />}
              </g>
            ))}
        {xs.map((x, i) =>
          i % labelEvery === 0 ? (
            <text key={i} x={xMid(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--color-text-tertiary)">
              {isDateLike(x) ? formatDate(String(x)) : formatValue(x)}
            </text>
          ) : null,
        )}
        {rows.map((_, i) => (
          <rect key={i} x={padL + step * i} y={0} width={step} height={H - padB} fill="transparent"
            onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="material-panel pointer-events-none absolute top-6 right-0 rounded-md px-3 py-2 text-footnote">
          <div className="font-medium">{isDateLike(xs[hover]) ? formatDate(String(xs[hover])) : formatValue(xs[hover])}</div>
          {series.map((s) => (
            <div key={s.key} className="flex justify-between gap-4 text-secondary">
              <span>{s.label}</span>
              <span className="font-medium text-primary tabular-nums">{formatValue(s.values[hover])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function niceMax(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p
  return 10 * p
}

function compact(v: number): string {
  return v >= 1000 ? `${(v / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k` : String(Math.round(v))
}

function List({ block, data }: { block: Block; data: unknown }) {
  const rows = asRows(data)
  if (rows.length === 0) return <Empty text="Nothing in the list" />
  return (
    <ul className="divide-y divide-stroke-light">
      {rows.map((r, i) => {
        const title = bind(block, 'title') ? getPath(r, bind(block, 'title')) : r
        const subtitle = bind(block, 'subtitle') ? getPath(r, bind(block, 'subtitle')) : undefined
        const meta = bind(block, 'meta') ? getPath(r, bind(block, 'meta')) : undefined
        return (
          <li key={i} className="flex items-baseline justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-medium">{formatValue(title)}</div>
              {subtitle != null && <div className="text-footnote text-secondary">{formatValue(subtitle)}</div>}
            </div>
            {meta != null && <div className="shrink-0 text-footnote text-tertiary">{formatValue(meta)}</div>}
          </li>
        )
      })}
    </ul>
  )
}

function KeyValue({ data }: { data: unknown }) {
  const rec = isRecord(data) ? data : isRecord(asRows(data)[0]) ? (asRows(data)[0] as Record<string, unknown>) : {}
  const entries = Object.entries(rec)
  if (entries.length === 0) return <Empty text="No fields" />
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-6 text-[15px]">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="border-b border-stroke-light py-2.5 text-secondary">{humanize(k)}</dt>
          <dd className="border-b border-stroke-light py-2.5 font-medium break-words">
            {isRecord(v) || Array.isArray(v) ? (
              <JsonTree value={v} collapsedDepth={1} />
            ) : typeof v === 'boolean' || /status|state/i.test(k) ? (
              <Pill value={formatValue(v)} />
            ) : (
              formatValue(v)
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Code({ block, data }: { block: Block; data: unknown }) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  const language = opt(block, 'language', '') as string
  // data that is not text is shown as JSON, whatever the block says
  const html = useMemo(() => highlight(text ?? '', typeof data === 'string' ? language : 'json').html, [text, data, language])
  return (
    <div className="relative">
      {language && (
        <span className="absolute top-2.5 right-3 text-caption2 uppercase tracking-wide text-tertiary">{language}</span>
      )}
      <pre className="overflow-x-auto rounded-lg bg-surface-secondary px-4 py-3.5 font-mono text-[13px] leading-relaxed">
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-lg bg-surface-secondary px-4 py-6 text-center text-footnote text-tertiary">{text}</div>
}
