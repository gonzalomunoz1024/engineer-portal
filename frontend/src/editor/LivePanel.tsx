import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { applyTransform, fieldPaths, firstCollectionPath, humanize, suggest } from '../lib/data'
import type { Block, Connection, Operation, Variable, ViewType } from '../types'
import { VIEW } from '../views/catalog'
import { useStudioRun } from '../studio/useStudioRun'
import { AgentModal } from './AgentKit'

const SHOW_AS: ViewType[] = ['table', 'status', 'stat', 'chart', 'timeline', 'list', 'keyvalue', 'code']
const TONES = [
  { value: 'info', label: 'Note', dot: 'var(--color-neutral)' },
  { value: 'success', label: 'Tip', dot: 'var(--color-healthy)' },
  { value: 'warning', label: 'Warning', dot: 'var(--color-warning)' },
  { value: 'critical', label: 'Danger', dot: 'var(--color-critical)' },
]

/** Side panel for the selected block. Plain choices first; the full API tools are one click away. */
export function BlockPanel(props: {
  block: Block
  onChange: (b: Block) => void
  connections: Connection[]
  variables: Variable[]
  onVariables: (v: Variable[]) => void
  onOpenTools: () => void
  onClose: () => void
  spaceId?: string
}) {
  const { block, onChange, onClose } = props
  return (
    <aside className="animate-slide-in-right flex w-[360px] shrink-0 flex-col border-l border-stroke-light bg-surface">
      <div className="flex h-12 items-center justify-between border-b border-stroke-light px-4">
        <span className="text-footnote font-semibold">{block.type === 'callout' ? 'Callout' : VIEW[block.type]?.label ?? 'Block'}</span>
        <button onClick={onClose} className="rounded-full p-1 text-tertiary hover:bg-surface-secondary hover:text-primary" aria-label="Close panel">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {block.type === 'terminal' ? (
          <TerminalSettings block={block} onChange={onChange} />
        ) : block.type === 'apicall' ? (
          <ApiCallSettings block={block} onChange={onChange} connections={props.connections} variables={props.variables} onVariables={props.onVariables} />
        ) : block.type === 'html' ? (
          <HtmlSettings block={block} onChange={onChange} spaceId={props.spaceId} />
        ) : block.type === 'callout' && !block.query ? (
          <Field label="Kind">
            <div className="grid grid-cols-2 gap-1.5">
              {TONES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => onChange({ ...block, options: { ...block.options, tone: t.value } })}
                  className={cx('flex items-center gap-2 rounded-lg border px-3 py-2 text-footnote', (block.options?.tone ?? 'info') === t.value ? 'border-accent bg-accent-tint font-medium' : 'border-stroke-light hover:bg-surface-secondary')}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.dot }} /> {t.label}
                </button>
              ))}
            </div>
          </Field>
        ) : (
          <LiveSettings {...props} />
        )}
      </div>
    </aside>
  )
}

function LiveSettings({ block, onChange, connections, variables, onVariables, onOpenTools }: Parameters<typeof BlockPanel>[0]) {
  const q = block.query
  const vars = useMemo(() => Object.fromEntries(variables.map((v) => [v.name, v.defaultValue ?? ''])), [variables])
  const run = useStudioRun(block, vars)
  const [ops, setOps] = useState<Operation[]>([])
  const autoBind = useRef(false)

  const connectionId = q?.connectionId ?? connections[0]?.id ?? ''
  useEffect(() => {
    if (!connectionId) return
    api.operations(connectionId).then(setOps).catch(() => setOps([]))
  }, [connectionId])

  const output = run.output
  const suggestions = useMemo(() => (output === undefined ? [] : suggest(output)), [output])
  const fits = new Set(suggestions.map((s) => s.type))
  const fields = useMemo(() => fieldPaths(output), [output])

  // After a new operation is picked: take the first list in the response and bind the obvious
  // fields, in one step. The list is worked out here from the response itself, so the fields are
  // never guessed from the output of the previous request.
  useEffect(() => {
    if (!autoBind.current || !run.result?.ok) return
    const body = run.result.body
    const transform = VIEW[block.type].expects === 'array' ? firstCollectionPath(body) ?? '' : ''
    let stale = false
    applyTransform(transform, body)
      .then((out) => {
        if (stale) return
        autoBind.current = false
        const s = suggest(out).find((x) => x.type === block.type)
        onChange({ ...block, transform, options: s ? { ...block.options, ...s.options } : block.options })
      })
      .catch(() => {})
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.result])

  const pickOp = (key: string) => {
    const o = ops.find((x) => `${x.method} ${x.path}` === key)
    if (!o) return
    const known = new Set(variables.map((v) => v.name))
    const added: Variable[] = []
    const params: Record<string, string> = {}
    o.params.filter((p) => p.in === 'query' && p.required).forEach((p) => {
      params[p.name] = `{{${p.name}}}`
      if (!known.has(p.name)) added.push({ name: p.name, label: humanize(p.name), defaultValue: '' })
    })
    const path = o.path.replace(/\{([^}]+)}/g, (_, n: string) => {
      if (!known.has(n)) added.push({ name: n, label: humanize(n), defaultValue: '' })
      return `{{${n}}}`
    })
    if (added.length) onVariables([...variables, ...added])
    autoBind.current = true
    onChange({
      ...block,
      title: block.title && block.title !== VIEW[block.type].label ? block.title : o.summary ?? block.title,
      query: { connectionId, method: o.method, path, params },
      transform: '',
      options: { ...block.options, bind: {}, columns: undefined },
    })
  }

  const switchType = (type: ViewType) => {
    const s = suggestions.find((x) => x.type === type)
    onChange({ ...block, type, options: { ...(s?.options ?? { bind: {} }) } })
  }
  const setBind = (slot: string, field: string) => {
    const bind = { ...(block.options?.bind ?? {}) }
    if (field) bind[slot] = field
    else delete bind[slot]
    onChange({ ...block, options: { ...block.options, bind } })
  }
  const columns = block.options?.columns ?? []
  const toggleColumn = (field: string) =>
    onChange({
      ...block,
      options: {
        ...block.options,
        columns: columns.some((c) => c.field === field) ? columns.filter((c) => c.field !== field) : [...columns, { field, label: humanize(field) }],
      },
    })

  const tokens = Array.from(new Set(`${q?.path ?? ''} ${Object.values(q?.params ?? {}).join(' ')}`.match(/\{\{\s*([\w.-]+)\s*}}/g)?.map((t) => t.replace(/[{}\s]/g, '')) ?? []))
  const setDefault = (name: string, value: string) => onVariables(variables.map((v) => (v.name === name ? { ...v, defaultValue: value } : v)))
  const opKey = q ? `${q.method} ${q.path.replace(/\{\{\s*([\w.-]+)\s*}}/g, '{$1}')}` : ''

  return (
    <div className="space-y-5">
      <Field label="Title">
        <input className="field" value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value })} placeholder="Shown above the view" />
      </Field>

      <Field label="Data from">
        <select className="field" value={connectionId} onChange={(e) => onChange({ ...block, query: { connectionId: e.target.value, method: 'GET', path: '', params: {} } })}>
          {connections.length === 0 && <option value="">No APIs connected yet</option>}
          {connections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="field mt-2" value={ops.some((o) => `${o.method} ${o.path}` === opKey) ? opKey : ''} onChange={(e) => pickOp(e.target.value)}>
          <option value="">{q?.path ? 'Custom request (see API tools)' : 'Choose what to show…'}</option>
          {ops.filter((o) => o.method === 'GET').map((o) => (
            <option key={`${o.method} ${o.path}`} value={`${o.method} ${o.path}`}>{o.summary ?? o.path}</option>
          ))}
        </select>
        <Status run={run} hasQuery={!!q?.path} />
      </Field>

      {tokens.length > 0 && (
        <Field label="Reader inputs" hint="Readers can change these above the page. Set what they start with.">
          <div className="space-y-2">
            {tokens.map((t) => {
              const v = variables.find((x) => x.name === t)
              return (
                <label key={t} className="flex items-center gap-2">
                  <span className="w-28 shrink-0 truncate text-footnote text-secondary">{v?.label ?? humanize(t)}</span>
                  <input className="field" value={v?.defaultValue ?? ''} placeholder="value" onChange={(e) => setDefault(t, e.target.value)} />
                </label>
              )
            })}
          </div>
        </Field>
      )}

      {q?.path && (
        <Field label="Show as">
          <div className="grid grid-cols-4 gap-1.5">
            {SHOW_AS.map((t) => (
              <button
                key={t}
                onClick={() => switchType(t)}
                className={cx('relative flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-caption', block.type === t ? 'border-accent bg-accent-tint font-medium text-accent' : 'border-stroke-light text-secondary hover:bg-surface-secondary')}
              >
                {fits.has(t) && block.type !== t && <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-accent" title="Fits this data" />}
                <Icon name={VIEW[t].icon} size={16} />
                {VIEW[t].label}
              </button>
            ))}
          </div>
        </Field>
      )}

      {q?.path && output !== undefined && VIEW[block.type].slots.length > 0 && (
        <Field label="Fields">
          <div className="space-y-2">
            {VIEW[block.type].slots.map((s) => (
              <label key={s.key} className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-footnote text-secondary">{s.label}{s.required && ' *'}</span>
                <select className="field" value={block.options?.bind?.[s.key] ?? ''} onChange={(e) => setBind(s.key, e.target.value)}>
                  <option value="">{s.required ? 'Choose…' : 'None'}</option>
                  {(block.type === 'stat' ? ['', ...fields] : fields).filter((f) => f !== '').map((f) => <option key={f} value={f}>{humanize(f)} ({f})</option>)}
                </select>
              </label>
            ))}
          </div>
        </Field>
      )}

      {q?.path && output !== undefined && block.type === 'table' && (
        <Field label="Columns" hint="Tick what readers see, in the order you tick them.">
          <div className="space-y-0.5">
            {fields.map((f) => {
              const on = columns.some((c) => c.field === f)
              return (
                <label key={f} className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-footnote hover:bg-surface-secondary">
                  <input type="checkbox" checked={on} onChange={() => toggleColumn(f)} className="h-4 w-4 accent-[var(--color-neutral)]" />
                  {humanize(f)} <span className="text-caption text-tertiary">{f}</span>
                </label>
              )
            })}
          </div>
        </Field>
      )}

      <div className="rounded-xl bg-surface-secondary p-3.5">
        <div className="text-footnote font-medium">Need more control?</div>
        <div className="mt-0.5 text-caption text-tertiary">Filter or sort with a transform, change the request, or bind fields from the raw response.</div>
        <button onClick={onOpenTools} className="mt-2.5 inline-flex items-center gap-1.5 text-footnote font-medium text-accent">
          <Icon name="command" size={14} /> Open API tools
        </button>
      </div>
    </div>
  )
}

function Status({ run, hasQuery }: { run: ReturnType<typeof useStudioRun>; hasQuery: boolean }) {
  if (!hasQuery) return null
  const r = run.result
  return (
    <div className="mt-2 flex items-center gap-1.5 text-caption text-tertiary">
      {run.running ? (
        <><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Fetching…</>
      ) : r?.ok ? (
        <><span className="h-1.5 w-1.5 rounded-full bg-healthy" /> Live · {r.durationMs} ms</>
      ) : r ? (
        <><span className="h-1.5 w-1.5 rounded-full bg-critical" /> {r.error ?? `The API answered ${r.status}`}</>
      ) : null}
      {run.transformError && <span className="text-critical">· The transform has an error</span>}
    </div>
  )
}

function TerminalSettings({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  const opt = (k: string, v: unknown) => onChange({ ...block, options: { ...block.options, [k]: v } })
  return (
    <div className="space-y-5">
      <Field label="Commands" hint="One command per line. Start a line with # for a note. Use {{name}} for a reader input, such as {{namespace}}.">
        <textarea value={block.markdown ?? ''} onChange={(e) => onChange({ ...block, markdown: e.target.value })} spellCheck={false}
          className="field field-mono h-48 w-full resize-y text-[12px] leading-relaxed" placeholder={'# Check you are signed in\nkubectl auth whoami'} />
      </Field>
      <Field label="What readers should see" hint="Optional. Shown under the commands so readers know it worked.">
        <textarea value={(block.options?.output as string) ?? ''} onChange={(e) => opt('output', e.target.value)} spellCheck={false}
          className="field field-mono h-28 w-full resize-y text-[12px] leading-relaxed" />
      </Field>
      <Field label="Shell">
        <div className="grid grid-cols-2 gap-1.5">
          {[['bash', 'macOS and Linux'], ['powershell', 'Windows']].map(([v, l]) => (
            <button key={v} onClick={() => opt('shell', v)}
              className={cx('rounded-lg border px-3 py-2 text-footnote', ((block.options?.shell as string) ?? 'bash') === v ? 'border-accent bg-accent-tint font-medium' : 'border-stroke-light hover:bg-surface-secondary')}>
              {l}
            </button>
          ))}
        </div>
      </Field>
    </div>
  )
}

function ApiCallSettings({ block, onChange, connections, variables, onVariables }: {
  block: Block
  onChange: (b: Block) => void
  connections: Connection[]
  variables: Variable[]
  onVariables: (v: Variable[]) => void
}) {
  const q = block.query ?? { connectionId: '', method: 'GET', path: '', params: {} }
  const setQ = (patch: Partial<typeof q>) => onChange({ ...block, query: { ...q, ...patch } })
  const capture = Object.entries((block.options?.capture as Record<string, string>) ?? {})
  const [name, field] = capture[0] ?? ['', '']
  const setCapture = (n: string, f: string) => {
    onChange({ ...block, options: { ...block.options, capture: n ? { [n]: f } : {} } })
    if (n && !variables.some((v) => v.name === n)) onVariables([...variables, { name: n, label: humanize(n), defaultValue: '' }])
  }
  const body = typeof q.body === 'string' ? q.body : q.body == null ? '' : JSON.stringify(q.body, null, 2)
  return (
    <div className="space-y-5">
      <Field label="API">
        <select className="field w-full" value={q.connectionId || connections[0]?.id || ''} onChange={(e) => setQ({ connectionId: e.target.value })}>
          {connections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Request" hint="Use {{name}} for a reader input, such as /requests/{{requestId}}.">
        <div className="flex gap-1.5">
          <select className="field w-24" value={q.method} onChange={(e) => setQ({ method: e.target.value })}>
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}
          </select>
          <input className="field field-mono min-w-0 flex-1" value={q.path} onChange={(e) => setQ({ path: e.target.value, connectionId: q.connectionId || connections[0]?.id || '' })} placeholder="/requests" />
        </div>
      </Field>
      {q.method !== 'GET' && (
        <Field label="Body (JSON)">
          <textarea className="field field-mono h-36 w-full resize-y text-[12px]" value={body} onChange={(e) => setQ({ body: e.target.value })} spellCheck={false} placeholder={'{\n  "name": "{{name}}"\n}'} />
        </Field>
      )}
      <Field label="Save from the response" hint="Optional. Puts a value from the response into a reader input, so the next steps can use it.">
        <div className="flex gap-1.5">
          <input className="field min-w-0 flex-1" value={name} onChange={(e) => setCapture(e.target.value.replace(/[^\w-]/g, ''), field)} placeholder="Input, e.g. requestId" />
          <input className="field field-mono min-w-0 flex-1" value={field} onChange={(e) => setCapture(name, e.target.value)} placeholder="Field, e.g. id" />
        </div>
      </Field>
    </div>
  )
}

function HtmlSettings({ block, onChange, spaceId }: { block: Block; onChange: (b: Block) => void; spaceId?: string }) {
  const [agent, setAgent] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const html = block.markdown ?? ''
  const set = (markdown: string) => onChange({ ...block, markdown })
  return (
    <div className="space-y-5">
      <button onClick={() => setAgent(true)}
        className="flex w-full items-center gap-3 rounded-xl bg-surface-secondary px-4 py-3.5 text-left transition hover:bg-accent-tint">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-surface"><Icon name="sparkle" size={16} /></span>
        <span>
          <span className="block text-footnote font-semibold">Build with an AI agent</span>
          <span className="block text-caption text-tertiary">Get the skill for your agent, then drop in what it makes</span>
        </span>
      </button>
      <Field label="File">
        <button onClick={() => fileRef.current?.click()} className="btn w-full">{html.trim() ? 'Replace with another file' : 'Choose an HTML file'}</button>
        <input ref={fileRef} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => e.target.files?.[0]?.text().then(set)} />
      </Field>
      <Field label="HTML" hint="Changes show on the page as you type. Live data comes from portal.get, described in the skill.">
        <textarea value={html} onChange={(e) => set(e.target.value)} spellCheck={false}
          placeholder="<h2>Hello</h2>" className="field field-mono h-72 w-full resize-y text-[12px] leading-relaxed" />
      </Field>
      {agent && <AgentModal spaceId={spaceId} onClose={() => setAgent(false)} onUse={(h) => set(h)} />}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-caption font-medium text-secondary">{label}</div>
      {children}
      {hint && <div className="mt-1.5 text-caption text-tertiary">{hint}</div>}
    </div>
  )
}
