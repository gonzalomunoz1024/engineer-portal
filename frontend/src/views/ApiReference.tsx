import { useEffect, useMemo, useState } from 'react'
import { JsonTree } from '../components/JsonTree'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { highlight } from '../lib/highlight'
import type { ApiField, ApiOperation, ApiReference, InvokeResult } from '../types'

// the same colours the "Try it" block gives a method: reads are green, removals red, the rest blue
const METHOD_TONE: Record<string, string> = {
  GET: 'bg-healthy-tint text-healthy',
  POST: 'bg-accent-tint text-accent',
  PUT: 'bg-accent-tint text-accent',
  PATCH: 'bg-accent-tint text-accent',
  DELETE: 'bg-critical-tint text-critical',
}

const anchor = (op: ApiOperation) => `op-${op.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`

/**
 * An API's reference, drawn from its OpenAPI document each time the page opens: every operation
 * with what it takes and what it answers. Reads can be tried right here.
 */
export function ApiReferenceView({ connectionId, pageId }: { connectionId: string; pageId?: string }) {
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [error, setError] = useState<string>()
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<string | null>(() => decodeURIComponent(window.location.hash.slice(1)) || null)

  useEffect(() => {
    if (!connectionId) return
    setRef(null)
    setError(undefined)
    api.reference(connectionId).then(setRef).catch((e: Error) => setError(e.message))
  }, [connectionId])

  // a link to one operation opens it and brings it into view
  useEffect(() => {
    if (!ref || !open) return
    document.getElementById(open)?.scrollIntoView({ block: 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref])

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!ref) return []
    if (!q) return ref.groups
    return ref.groups
      .map((g) => ({ ...g, operations: g.operations.filter((o) => `${o.method} ${o.path} ${o.summary ?? ''}`.toLowerCase().includes(q)) }))
      .filter((g) => g.operations.length > 0)
  }, [ref, filter])

  if (!connectionId) return <Note>Choose the API this reference is for.</Note>
  if (error) return <Note warning>{error}</Note>
  if (!ref)
    return (
      <div className="space-y-3">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    )

  const total = ref.groups.reduce((n, g) => n + g.operations.length, 0)

  return (
    <div data-api-reference>
      {ref.description && <p className="text-body text-secondary">{ref.description}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-stroke-light bg-surface-secondary px-3.5 py-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-tint">
          <Icon name="search" size={14} className="shrink-0 text-tertiary" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Find one of ${total} operations`}
            aria-label="Find an operation"
            className="no-focus-ring min-w-0 flex-1 bg-transparent text-footnote outline-none placeholder:text-tertiary"
          />
        </label>
        <span className="text-caption text-tertiary">
          {ref.title}{ref.version ? ` · version ${ref.version}` : ''} · read from its OpenAPI document just now
        </span>
      </div>

      {groups.length === 0 && <p className="mt-8 text-footnote text-tertiary">No operation matches “{filter}”.</p>}

      {groups.map((g) => (
        <section key={g.name} className="mt-10">
          <h2 className="text-title2 font-semibold tracking-tight">{g.name}</h2>
          {g.description && <p className="mt-1 text-subheadline text-secondary">{g.description}</p>}
          <div className="mt-4 overflow-hidden rounded-xl border border-stroke-light">
            {g.operations.map((op, i) => {
              const id = anchor(op)
              return (
                <Operation
                  key={op.id}
                  op={op}
                  id={id}
                  first={i === 0}
                  open={open === id}
                  onToggle={() => setOpen((o) => (o === id ? null : id))}
                  connectionId={connectionId}
                  pageId={pageId}
                />
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function Operation({ op, id, first, open, onToggle, connectionId, pageId }: {
  op: ApiOperation
  id: string
  first: boolean
  open: boolean
  onToggle: () => void
  connectionId: string
  pageId?: string
}) {
  return (
    <div id={id} data-operation={op.id} className={cx('scroll-mt-20', !first && 'border-t border-stroke-light')}>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-secondary/60"
      >
        <span className={cx('w-[58px] shrink-0 rounded-md py-0.5 text-center font-mono text-[11px] font-semibold', METHOD_TONE[op.method] ?? 'bg-surface-secondary text-secondary')}>
          {op.method}
        </span>
        <code className={cx('shrink-0 font-mono text-[13px]', op.deprecated && 'text-tertiary line-through')}>{op.path}</code>
        <span className="min-w-0 flex-1 truncate text-footnote text-secondary">{op.summary}</span>
        {op.deprecated && <span className="rounded-full bg-warning-tint px-2 py-0.5 text-caption2 font-medium text-warning">Deprecated</span>}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} className="shrink-0 text-tertiary" />
      </button>

      {open && (
        <div className="animate-fade-in space-y-6 border-t border-stroke-light bg-surface-tertiary/40 px-4 py-5">
          {op.description && op.description !== op.summary && <p className="text-subheadline text-secondary">{op.description}</p>}

          {op.params.length > 0 && (
            <Part title="Parameters">
              <Fields fields={op.params} showIn />
            </Part>
          )}

          {op.request && (
            <Part title={`Body${op.request.required ? '' : ' (optional)'}`} note={op.request.description}>
              <Fields fields={op.request.fields} />
              {op.request.example !== undefined && op.request.example !== null && <Example value={op.request.example} label="Example body" />}
            </Part>
          )}

          {op.responses.length > 0 && (
            <Part title="Answers">
              <div className="space-y-4">
                {op.responses.map((r) => (
                  <div key={r.status}>
                    <div className="flex items-center gap-2 text-footnote">
                      <span className={cx('h-2 w-2 rounded-full', r.status.startsWith('2') ? 'bg-healthy' : r.status.startsWith('4') || r.status.startsWith('5') ? 'bg-critical' : 'bg-warning')} />
                      <span className="font-mono font-medium">{r.status}</span>
                      {r.description && <span className="text-secondary">{r.description}</span>}
                    </div>
                    {r.fields.length > 0 && <div className="mt-2"><Fields fields={r.fields} /></div>}
                    {r.example !== undefined && r.example !== null && <Example value={r.example} label="Example" />}
                  </div>
                ))}
              </div>
            </Part>
          )}

          {op.method === 'GET' && <TryIt op={op} connectionId={connectionId} pageId={pageId} />}
        </div>
      )}
    </div>
  )
}

function Part({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-caption font-semibold uppercase tracking-wide text-tertiary">{title}</div>
      {note && <p className="mb-2 text-footnote text-secondary">{note}</p>}
      {children}
    </div>
  )
}

/** Parameters, or the fields of a body. A list's items are shown once, as "each item". */
function Fields({ fields, showIn }: { fields: ApiField[]; showIn?: boolean }) {
  const list = fields.length > 0 && fields.every((f) => f.name.startsWith('[]'))
  const rows = list ? fields.filter((f) => f.name !== '[]').map((f) => ({ ...f, name: f.name.replace(/^\[]\./, '') })) : fields
  if (rows.length === 0) return list ? <p className="text-footnote text-secondary">A list of {fields[0].type ?? 'items'}.</p> : null
  return (
    <div>
      {list && <p className="mb-1.5 text-footnote text-secondary">A list. Each item has:</p>}
      <div className="overflow-x-auto rounded-lg border border-stroke-light bg-surface">
        <table className="w-full text-left text-footnote">
          <tbody>
            {rows.map((f) => {
              const depth = f.name.split('.').length - 1
              return (
                <tr key={`${f.in ?? ''}:${f.name}`} className="border-t border-stroke-light first:border-t-0">
                  <td className="py-2 pr-3 pl-3 align-top whitespace-nowrap" style={{ paddingLeft: 12 + depth * 14 }}>
                    <code className="font-mono text-[12.5px] font-medium">{depth > 0 ? f.name.split('.').pop() : f.name}</code>
                    {f.required && <span className="ml-1.5 text-caption2 font-medium text-critical">required</span>}
                  </td>
                  <td className="min-w-[9rem] py-2 pr-3 align-top text-tertiary">
                    {f.type}
                    {showIn && f.in && <span className="ml-1.5 text-caption2">in {f.in}</span>}
                  </td>
                  <td className="w-full py-2 pr-3 align-top text-secondary">
                    {f.description}
                    {f.example !== undefined && f.example !== null && typeof f.example !== 'object' && (
                      <span className="text-tertiary">{f.description ? ' ' : ''}For example <code className="font-mono text-[12px]">{String(f.example)}</code></span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Example({ value, label }: { value: unknown; label: string }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  const html = useMemo(() => highlight(text, typeof value === 'string' ? '' : 'json').html, [text, value])
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="mt-2 overflow-hidden rounded-lg bg-surface-secondary">
      <div className="flex items-center justify-between px-3 pt-2 text-caption text-tertiary">
        <span>{label}</span>
        <button onClick={copy} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-surface hover:text-primary">
          <Icon name={copied ? 'check' : 'copy'} size={12} /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto px-3 pt-1 pb-3 font-mono text-[12.5px] leading-[1.6]"><code className="hljs" dangerouslySetInnerHTML={{ __html: html }} /></pre>
    </div>
  )
}

/** Sends a read with the values typed here and shows the answer. Only GET: a reference never changes anything. */
function TryIt({ op, connectionId, pageId }: { op: ApiOperation; connectionId: string; pageId?: string }) {
  const inputs = op.params.filter((p) => p.in === 'path' || p.in === 'query')
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(inputs.map((p) => [p.name, p.example !== undefined && p.example !== null && typeof p.example !== 'object' ? String(p.example) : ''])))
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<InvokeResult | null>(null)
  const missing = inputs.filter((p) => p.required && !values[p.name]?.trim())

  const send = async () => {
    setBusy(true)
    const path = op.path.replace(/\{([^}]+)}/g, (_, name: string) => encodeURIComponent(values[name] ?? ''))
    const params = Object.fromEntries(inputs.filter((p) => p.in === 'query' && values[p.name]?.trim()).map((p) => [p.name, values[p.name].trim()]))
    try {
      setResult(pageId
        ? await api.pageGet(pageId, connectionId, path, params, {})
        : await api.invoke({ connectionId, method: 'GET', path, params }, {}, true))
    } catch (e) {
      setResult({ ok: false, status: 0, durationMs: 0, fetchedAt: '', cached: false, url: path, connectionName: '', body: null, error: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-try-it className="rounded-xl border border-stroke-light bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-end gap-3">
        {inputs.map((p) => (
          <label key={p.name} className="min-w-[140px] flex-1">
            <span className="mb-1 block text-caption text-tertiary">{p.name}{p.required ? '' : ' (optional)'}</span>
            <input
              className="field field-mono"
              value={values[p.name] ?? ''}
              onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && missing.length === 0 && send()}
            />
          </label>
        ))}
        {inputs.length === 0 && <span className="flex-1 text-footnote text-secondary">Send this read and see what comes back.</span>}
        <button onClick={send} disabled={busy || missing.length > 0} className="btn btn-primary !px-3.5 !py-1.5 text-footnote disabled:opacity-50">
          <Icon name="play" size={12} /> {busy ? 'Sending…' : 'Try it'}
        </button>
      </div>
      {missing.length > 0 && <p className="mt-2 text-caption text-tertiary">Fill in {missing.map((p) => p.name).join(', ')} to try it.</p>}
      {result && (
        <div className="animate-fade-in mt-3 border-t border-stroke-light pt-3">
          <div className="mb-2 flex items-center gap-2 text-caption">
            <span className={cx('h-2 w-2 rounded-full', result.ok ? 'bg-healthy' : 'bg-critical')} />
            <span className="font-medium">{result.ok ? `${result.status} OK` : result.status ? `${result.status} Error` : 'Could not send'}</span>
            {result.durationMs > 0 && <span className="text-tertiary">· {result.durationMs} ms</span>}
          </div>
          {result.error && !result.ok && <p className="mb-2 text-footnote text-critical">{result.error}</p>}
          {result.body !== null && result.body !== undefined && (
            <div className="max-h-80 overflow-auto rounded-lg bg-surface-secondary px-3 py-2">
              {typeof result.body === 'object'
                ? <JsonTree value={result.body} collapsedDepth={2} />
                : <pre className="font-mono text-[12.5px] whitespace-pre-wrap">{String(result.body)}</pre>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Note({ children, warning }: { children: React.ReactNode; warning?: boolean }) {
  return (
    <div className={cx('flex items-start gap-2.5 rounded-lg px-4 py-3.5 text-footnote', warning ? 'bg-warning-tint text-warning' : 'bg-surface-secondary text-secondary')}>
      <Icon name={warning ? 'warning' : 'info'} size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  )
}
