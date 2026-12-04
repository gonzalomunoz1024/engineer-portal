import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { VIEW } from '../views/catalog'
import type { ComposeJob, Connection, Operation, Space } from '../types'
import { useToast } from './Toast'
import { Button } from './ui/Button'
import { Icon } from './ui/Icons'
import { Modal, useOverlayClose } from './ui/Overlay'

/**
 * Feature 4: describe a page in words, pick where its data comes from, and Devin drafts it.
 * The result is an ordinary draft, opened in the Studio for the author to finish.
 */
export function ComposeModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} width="max-w-xl">
      <ComposeBody />
    </Modal>
  )
}

function ComposeBody() {
  const close = useOverlayClose()
  const navigate = useNavigate()
  const toast = useToast()
  const [spaces, setSpaces] = useState<Space[]>([])
  const [connections, setConnections] = useState<Connection[]>([])
  const [ops, setOps] = useState<Operation[]>([])
  const [provider, setProvider] = useState<'devin' | 'local'>('devin')
  const [prompt, setPrompt] = useState('')
  const [spaceId, setSpaceId] = useState('')
  const [connectionId, setConnectionId] = useState('')
  const [op, setOp] = useState('')
  const [job, setJob] = useState<ComposeJob | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.spaces().then((s) => {
      setSpaces(s)
      setSpaceId((cur) => cur || s[0]?.id || '')
    })
    api.connections().then((c) => {
      setConnections(c)
      setConnectionId((cur) => cur || c[0]?.id || '')
    })
    api.composerInfo().then((i) => setProvider(i.provider)).catch(() => {})
  }, [])

  useEffect(() => {
    setOp('')
    if (!connectionId) return setOps([])
    api.operations(connectionId).then(setOps).catch(() => setOps([]))
  }, [connectionId])

  // poll Devin while it works
  useEffect(() => {
    if (!job || job.status !== 'RUNNING') return
    const t = setInterval(() => api.composeJob(job.id).then(setJob).catch(() => {}), 5000)
    return () => clearInterval(t)
  }, [job])

  const chosenOp = useMemo(() => ops.find((o) => `${o.method} ${o.path}` === op), [ops, op])

  const start = async () => {
    setBusy(true)
    try {
      const j = await api.compose({
        prompt,
        spaceId,
        connectionId: connectionId || undefined,
        method: chosenOp?.method,
        path: chosenOp?.path,
      })
      setJob(j)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const open = async () => {
    if (!job) return
    setBusy(true)
    try {
      const page = await api.applyCompose(job.id)
      close()
      navigate(`/studio/${page.id}`)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-stroke-light px-6 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-tint text-accent">
          <Icon name="wand" size={19} />
        </div>
        <div className="flex-1">
          <div className="text-[17px] font-semibold">Draft a page</div>
          <div className="text-footnote text-tertiary">
            {provider === 'devin' ? 'Devin writes the first draft. You finish it in the Studio.' : 'Demo mode: no Devin key is set, so a local draft is built from the API response.'}
          </div>
        </div>
        <button onClick={close} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary" aria-label="Close">
          <Icon name="close" size={17} />
        </button>
      </div>

      {!job ? (
        <div className="space-y-4 px-6 py-5">
          <textarea
            autoFocus
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Show my team's failed evaluations this week, grouped by guardrail, and explain how to request an exemption."
            className="field text-[15px]"
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Space">
              <select className="field" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Data from">
              <select className="field" value={connectionId} onChange={(e) => setConnectionId(e.target.value)}>
                <option value="">No API</option>
                {connections.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          {ops.length > 0 && (
            <Field label="Start from this call (optional, gives Devin a real sample)">
              <select className="field" value={op} onChange={(e) => setOp(e.target.value)}>
                <option value="">Let Devin choose</option>
                {ops.map((o) => (
                  <option key={`${o.method} ${o.path}`} value={`${o.method} ${o.path}`}>
                    {o.method} {o.path}{o.summary ? ` · ${o.summary}` : ''}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="flex justify-end pt-1">
            <Button variant="primary" disabled={!prompt.trim() || !spaceId || busy} onClick={start}>
              {busy ? 'Starting…' : provider === 'devin' ? 'Ask Devin' : 'Draft it'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="px-6 py-5">
          {job.status === 'RUNNING' && (
            <div className="flex items-center gap-3 rounded-lg bg-surface-secondary px-4 py-3.5 text-footnote">
              <span className="h-2 w-2 animate-pulse-subtle rounded-full bg-accent" />
              <span className="flex-1">Devin is drafting. This usually takes a few minutes; you can close this and come back.</span>
              {job.sessionUrl && (
                <a href={job.sessionUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent">
                  Watch <Icon name="external" size={13} />
                </a>
              )}
            </div>
          )}
          {job.status === 'FAILED' && (
            <div className="rounded-lg bg-critical-tint px-4 py-3.5 text-footnote text-critical">{job.error}</div>
          )}
          {job.draft && (
            <div className="mt-4">
              <div className="text-[17px] font-semibold">{job.draft.title}</div>
              {job.draft.summary && <div className="mt-0.5 text-footnote text-secondary">{job.draft.summary}</div>}
              <ul className="mt-4 divide-y divide-stroke-light rounded-lg border border-stroke-light">
                {job.draft.blocks.map((b, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-footnote">
                    <Icon name={VIEW[b.type]?.icon ?? 'doc'} size={15} className="text-tertiary" />
                    <span className="flex-1 truncate">{b.title || (b.markdown ?? '').slice(0, 70) || VIEW[b.type]?.label}</span>
                    <span className="text-tertiary">{VIEW[b.type]?.label ?? b.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setJob(null)}>Start over</Button>
            <Button variant="primary" disabled={!job.draft || busy} onClick={open}>
              Open draft in Studio
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-caption font-medium text-secondary">{label}</span>
      {children}
    </label>
  )
}
