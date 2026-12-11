import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/ui/Icons'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import type { Connection, Operation, QuerySpec, Variable } from '../types'
import type { StudioRun } from './useStudioRun'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

/** Pane 1: where the data comes from. Pick an operation from the API's spec, or type a path. */
export function RequestPane({
  query,
  onChange,
  connections,
  variables,
  testVars,
  onTestVar,
  run,
}: {
  query: QuerySpec
  onChange: (q: QuerySpec) => void
  connections: Connection[]
  variables: Variable[]
  testVars: Record<string, string>
  onTestVar: (name: string, value: string) => void
  run: StudioRun
}) {
  const [ops, setOps] = useState<Operation[]>([])
  useEffect(() => {
    if (!query.connectionId) return setOps([])
    api.operations(query.connectionId).then(setOps).catch(() => setOps([]))
  }, [query.connectionId])

  const byTag = useMemo(() => {
    const m = new Map<string, Operation[]>()
    ops.forEach((o) => m.set(o.tag, [...(m.get(o.tag) ?? []), o]))
    return [...m.entries()]
  }, [ops])

  const pickOp = (key: string) => {
    const o = ops.find((x) => `${x.method} ${x.path}` === key)
    if (!o) return
    const varNames = new Set(variables.map((v) => v.name))
    const params: Record<string, string> = {}
    o.params.filter((p) => p.in === 'query').forEach((p) => {
      params[p.name] = varNames.has(p.name) ? `{{${p.name}}}` : ''
    })
    const path = o.path.replace(/\{([^}]+)}/g, (_, n: string) => `{{${n}}}`)
    onChange({ ...query, method: o.method, path, params })
  }

  const params = Object.entries(query.params ?? {})
  const setParam = (i: number, k: string, v: string) => {
    const next = params.slice()
    next[i] = [k, v]
    onChange({ ...query, params: Object.fromEntries(next) })
  }
  const removeParam = (i: number) => onChange({ ...query, params: Object.fromEntries(params.filter((_, j) => j !== i)) })
  const addParam = () => onChange({ ...query, params: { ...(query.params ?? {}), '': '' } })

  const r = run.result
  return (
    <div className="space-y-4">
      <PaneTitle n={1} title="Request" />
      <div>
        <Label>API</Label>
        {connections.length === 0 ? (
          <Link to="/hub?tab=connections" className="text-footnote font-medium text-accent">Add a connection first</Link>
        ) : (
          <select className="field" value={query.connectionId} onChange={(e) => onChange({ ...query, connectionId: e.target.value })}>
            <option value="">Choose an API</option>
            {connections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </div>
      {ops.length > 0 && (
        <div>
          <Label>Operation</Label>
          <select
            className="field"
            value={ops.some((o) => o.method === query.method && o.path === query.path) ? `${query.method} ${query.path}` : ''}
            onChange={(e) => pickOp(e.target.value)}
          >
            <option value="">Pick from the API's spec…</option>
            {byTag.map(([tag, list]) => (
              <optgroup key={tag} label={tag}>
                {list.map((o) => (
                  <option key={`${o.method} ${o.path}`} value={`${o.method} ${o.path}`}>
                    {o.method} {o.path}{o.summary ? ` · ${o.summary}` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      <div className="flex gap-2">
        <select className="field field-mono w-[5.5rem]" value={query.method} onChange={(e) => onChange({ ...query, method: e.target.value })}>
          {METHODS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input className="field field-mono flex-1" value={query.path} placeholder="/path" onChange={(e) => onChange({ ...query, path: e.target.value })} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label inline>Query parameters</Label>
          <button className="text-caption font-medium text-accent" onClick={addParam}>Add</button>
        </div>
        <div className="space-y-1.5">
          {params.map(([k, v], i) => (
            <div key={i} className="flex gap-1.5">
              <input className="field field-mono w-2/5" value={k} placeholder="name" onChange={(e) => setParam(i, e.target.value, v)} />
              <input className="field field-mono flex-1" value={v} placeholder="value or {{variable}}" onChange={(e) => setParam(i, k, e.target.value)} />
              <button onClick={() => removeParam(i)} className="px-1 text-tertiary hover:text-critical" aria-label="Remove"><Icon name="close" size={14} /></button>
            </div>
          ))}
          {params.length === 0 && <div className="text-caption text-tertiary">None</div>}
        </div>
      </div>
      {variables.length > 0 && (
        <div>
          <Label>Try with</Label>
          <div className="space-y-1.5">
            {variables.map((v) => (
              <div key={v.name} className="flex items-center gap-2">
                <span className="w-24 truncate font-mono text-caption text-secondary">{`{{${v.name}}}`}</span>
                <input className="field flex-1" value={testVars[v.name] ?? ''} onChange={(e) => onTestVar(v.name, e.target.value)} />
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center gap-3 border-t border-stroke-light pt-3">
        <button onClick={run.run} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-caption font-medium text-white active:scale-[0.97]">
          <Icon name="play" size={12} /> Run
        </button>
        <span className={cx('text-caption', r && !r.ok ? 'text-critical' : 'text-tertiary')}>
          {run.running ? 'Running…' : r ? (r.ok ? `${r.status} · ${r.durationMs} ms` : r.error) : 'Runs as you type'}
        </span>
      </div>
    </div>
  )
}

export function PaneTitle({ n, title, right }: { n: number; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-secondary text-caption2 font-semibold text-secondary">{n}</span>
      <span className="text-footnote font-semibold">{title}</span>
      <div className="flex-1" />
      {right}
    </div>
  )
}

export function Label({ children, inline }: { children: React.ReactNode; inline?: boolean }) {
  return <span className={cx('text-caption font-medium text-secondary', inline ? '' : 'mb-1.5 block')}>{children}</span>
}
