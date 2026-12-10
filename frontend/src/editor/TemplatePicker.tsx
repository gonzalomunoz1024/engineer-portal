import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Modal } from '../components/ui/Overlay'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import type { Space, Template } from '../types'
import { AgentKit, type AgentPath } from './AgentKit'

/**
 * "New page" starts here. Every published page is a template, so the gallery grows as people
 * write. Capabilities are read from each page's blocks, so a filter like "Screenshots" always
 * shows real examples of that capability.
 */
export function TemplatePicker({ spaceId: initialSpace, onClose, begin }: { spaceId?: string; onClose: () => void; begin?: 'templates' | AgentPath }) {
  const [spaces, setSpaces] = useState<Space[]>([])
  const [templates, setTemplates] = useState<Template[] | null>(null)
  const [cap, setCap] = useState<string>('All')
  const [q, setQ] = useState('')
  const [spaceId, setSpaceId] = useState(initialSpace ?? '')
  const [busy, setBusy] = useState<string>()
  const [agent, setAgent] = useState<AgentPath | null>(begin && begin !== 'templates' ? begin : null)
  const navigate = useNavigate()
  const toast = useToast()

  useEffect(() => {
    api.templates().then(setTemplates).catch(() => setTemplates([]))
    api.spaces().then(setSpaces).catch(() => {})
  }, [])
  useEffect(() => {
    if (!spaceId && spaces[0]) setSpaceId(spaces[0].id)
  }, [spaces, spaceId])

  const caps = useMemo(() => {
    const count = new Map<string, number>()
    templates?.forEach((t) => t.capabilities.forEach((c) => count.set(c, (count.get(c) ?? 0) + 1)))
    return ['All', ...[...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c)]
  }, [templates])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (templates ?? []).filter((t) => (cap === 'All' || t.capabilities.includes(cap)) &&
      (!s || `${t.title} ${t.summary ?? ''} ${t.spaceName}`.toLowerCase().includes(s)))
  }, [templates, cap, q])

  const start = async (fromPageId?: string) => {
    if (!spaceId) return
    setBusy(fromPageId ?? 'blank')
    try {
      const p = await api.createPage({ spaceId, fromPageId, title: fromPageId ? undefined : '' })
      onClose()
      navigate(`/edit/${p.id}`)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(undefined)
    }
  }

  const fromAgent = async (html: string, title: string) => {
    if (!spaceId) throw new Error('Choose a space first')
    const p = await api.createPage({ spaceId, title })
    await api.saveDraft(p.id, { content: { ...p.draft, title: title || p.draft.title, blocks: [{ id: Math.random().toString(36).slice(2, 10), type: 'html', markdown: html }] } })
    onClose()
    navigate(`/edit/${p.id}`)
  }

  return (
    <Modal onClose={onClose} width="max-w-4xl" panelClassName="h-[80vh]">
      <div className="flex items-start justify-between gap-4 border-b border-stroke-light px-6 pt-5 pb-4">
        <div>
          <h2 className="text-title3 font-semibold">{agent ? 'Build with an AI agent' : 'New page'}</h2>
          <p className="mt-0.5 text-footnote text-tertiary">
            {agent ? 'Devin builds it, or your own agent does. The portal gives it the look and the live APIs.' : 'Start blank, from any page that already works the way you want, or with your AI agent.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {spaces.length > 1 && (
            <label className="flex items-center gap-2 text-footnote text-tertiary">
              In
              <select value={spaceId} onChange={(e) => setSpaceId(e.target.value)} className="field w-52">
                {spaces.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
              </select>
            </label>
          )}
          <button onClick={onClose} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary" aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
      </div>

      {agent ? <AgentKit spaceId={spaceId} initial={agent} useLabel="Create page" onUse={fromAgent} onBack={() => setAgent(null)} /> : <>
      <div className="flex flex-wrap items-center gap-1.5 px-6 pt-4">
        {caps.map((c) => (
          <button key={c} onClick={() => setCap(c)}
            className={cx('rounded-full px-3 py-1 text-footnote transition', cap === c ? 'bg-primary text-surface' : 'bg-surface-secondary text-secondary hover:text-primary')}>
            {c}
          </button>
        ))}
        <div className="flex-1" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" className="field w-56" />
      </div>

      <div className="grid flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-3">
        <button onClick={() => start()} disabled={!!busy}
          className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-stroke text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white"><Icon name="plus" size={18} strokeWidth={2.2} /></span>
          <span className="text-body font-medium">{busy === 'blank' ? 'Creating…' : 'Blank page'}</span>
        </button>
        <button onClick={() => setAgent('devin')} disabled={!!busy}
          className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-stroke px-4 text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-surface"><Icon name="sparkle" size={18} /></span>
          <span className="text-body font-medium">Build with an AI agent</span>
          <span className="text-caption text-tertiary">Devin, or your own copilot</span>
        </button>
        {templates === null && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[150px] rounded-xl" />)}
        {shown.map((t) => (
          <button key={t.pageId} onClick={() => start(t.pageId)} disabled={!!busy}
            className="group flex min-h-[150px] flex-col rounded-xl border border-stroke-light p-4 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
            <div className="flex items-center gap-1.5 text-caption text-tertiary">
              <span>{t.spaceIcon}</span> {t.spaceName}
            </div>
            <div className="mt-1.5 text-body font-semibold leading-snug">{busy === t.pageId ? 'Creating…' : t.title}</div>
            {t.summary && <div className="mt-1 line-clamp-2 text-footnote text-secondary">{t.summary}</div>}
            <div className="mt-auto flex flex-wrap gap-1 pt-3">
              {t.capabilities.slice(0, 4).map((c) => (
                <span key={c} className={cx('rounded-full px-2 py-0.5 text-caption2', c === cap ? 'bg-accent text-white' : 'bg-surface-secondary text-secondary')}>{c}</span>
              ))}
              {t.capabilities.length > 4 && <span className="px-1 text-caption2 text-tertiary">+{t.capabilities.length - 4}</span>}
            </div>
          </button>
        ))}
        {templates !== null && shown.length === 0 && (
          <div className="col-span-full py-10 text-center text-footnote text-tertiary">No templates match. Try another filter.</div>
        )}
      </div>
      </>}
    </Modal>
  )
}
