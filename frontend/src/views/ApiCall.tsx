import { useState } from 'react'
import { JsonTree } from '../components/JsonTree'
import { Icon } from '../components/ui/Icons'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { getPath, isRecord } from '../lib/data'
import type { Block, InvokeResult } from '../types'
import { fill } from './Terminal'

/**
 * "Try it": one API call a reader sends on purpose, step by step through a primer.
 *
 * block.query is the request (any method; {{inputs}} fill in path, params and body). The call goes
 * through the portal's proxy, so credentials stay on the server, and a reader can only send the
 * request the author published. Nothing runs until the
 * reader presses Send, and the freshness guardian never sends these.
 *
 * options.capture { inputName: "field.path" } copies values from the response into the page's
 *                 reader inputs, so the next step can use them (send a request, then watch it).
 * options.env     the environment variable readers' own scripts use for the base URL (for curl)
 */
export function ApiCall({ block, vars, onVars, pageId }: { block: Block; vars: Record<string, string>; onVars?: (v: Record<string, string>) => void; pageId?: string }) {
  const q = block.query
  const [result, setResult] = useState<InvokeResult>()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
  if (!q?.path) return <div className="rounded-lg border border-dashed border-stroke px-4 py-5 text-footnote text-tertiary">Choose the request in the panel.</div>

  const method = (q.method || 'GET').toUpperCase()
  const params = Object.entries(q.params ?? {}).filter(([, v]) => v !== '')
  const path = fill(q.path, vars) + (params.length ? '?' + params.map(([k, v]) => `${k}=${encodeURIComponent(fill(v, vars))}`).join('&') : '')
  const body = q.body == null || q.body === '' ? undefined : fill(typeof q.body === 'string' ? q.body : JSON.stringify(q.body, null, 2), vars)
  const capture = (block.options?.capture as Record<string, string> | undefined) ?? {}
  const env = (block.options?.env as string | undefined) ?? 'PLATFORM_API'

  const curl = [
    `curl -X ${method} "$${env}${path}"`,
    `  -H "Authorization: Bearer $PLATFORM_TOKEN"`,
    ...(body ? [`  -H "Content-Type: application/json"`, `  -d '${body.replace(/'/g, "'\\''")}'`] : []),
  ].join(' \\\n')

  const send = async () => {
    setBusy(true)
    try {
      let parsed: unknown = undefined
      if (body) {
        try {
          parsed = JSON.parse(body)
        } catch {
          parsed = body
        }
      }
      // on a published page the server sends the saved request; while authoring, the one on screen
      const r = pageId ? await api.runBlock(pageId, block.id, vars, true) : await api.invoke({ ...q, method, body: parsed }, vars, true)
      setResult(r)
      if (r.ok && Object.keys(capture).length) {
        const got: Record<string, string> = {}
        for (const [name, field] of Object.entries(capture)) {
          const v = getPath(r.body, field)
          if (v !== undefined && v !== null) got[name] = String(v)
        }
        setSaved(got)
        if (Object.keys(got).length) onVars?.(got)
      }
    } catch (e) {
      setResult({ ok: false, status: 0, durationMs: 0, fetchedAt: '', cached: false, url: '', connectionName: '', body: null, error: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* select it instead */
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-stroke-light bg-surface shadow-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className={cx('rounded-md px-2 py-0.5 font-mono text-[12px] font-semibold',
          method === 'GET' ? 'bg-healthy-bg text-healthy' : method === 'DELETE' ? 'bg-critical-bg text-critical' : 'bg-accent-tint text-accent')}>
          {method}
        </span>
        <code className="min-w-0 flex-1 truncate font-mono text-[13px]" title={path}>{path}</code>
        <button onClick={copyCurl} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption text-secondary hover:bg-surface-secondary hover:text-primary">
          <Icon name={copied ? 'check' : 'copy'} size={12} /> {copied ? 'Copied' : 'Copy as curl'}
        </button>
        <button onClick={send} disabled={busy} className="btn btn-primary !px-3.5 !py-1.5 text-footnote">
          <Icon name="play" size={12} /> {busy ? 'Sending…' : result ? 'Send again' : 'Send'}
        </button>
      </div>

      {body && (
        <div className="border-t border-stroke-light bg-surface-secondary/60 px-4 py-3">
          <div className="mb-1 text-caption text-tertiary">Body</div>
          <pre className="overflow-x-auto font-mono text-[12.5px] leading-[1.6]">{body}</pre>
        </div>
      )}

      {result && (
        <div className="animate-fade-in border-t border-stroke-light px-4 py-3">
          <div className="mb-2 flex items-center gap-2 text-caption">
            <span className={cx('h-2 w-2 rounded-full', result.ok ? 'bg-healthy' : 'bg-critical')} />
            <span className="font-medium">{result.ok ? `${result.status} OK` : result.status ? `${result.status} Error` : 'Could not send'}</span>
            {result.durationMs > 0 && <span className="text-tertiary">· {result.durationMs} ms</span>}
          </div>
          {result.error && !result.ok && <p className="mb-2 text-footnote text-critical">{result.error}</p>}
          {Object.keys(saved).length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {Object.entries(saved).map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint px-2.5 py-0.5 text-caption text-accent">
                  <Icon name="check" size={11} /> {k} = <b className="font-mono font-medium">{v}</b>, used in the next steps
                </span>
              ))}
            </div>
          )}
          {result.body !== null && result.body !== undefined && (
            <div className="max-h-80 overflow-auto rounded-lg bg-surface-secondary px-3 py-2">
              {isRecord(result.body) || Array.isArray(result.body)
                ? <JsonTree value={result.body} collapsedDepth={2} />
                : <pre className="font-mono text-[12.5px] whitespace-pre-wrap">{String(result.body)}</pre>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
