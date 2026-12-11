import { htmlMeta } from '../views/HtmlFrame'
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
import { ImportDocs } from './ImportDocs'

/**
 * "New page" starts here. Every published page is a template, so the gallery grows as people
 * write. Capabilities are read from each page's blocks, so a filter like "Screenshots" always
 * shows real examples of that capability.
 */
export function TemplatePicker({ spaceId: initialSpace, onClose, begin }: { spaceId?: string; onClose: () => void; begin?: 'templates' | 'import' | AgentPath }) {
  const [spaces, setSpaces] = useState<Space[]>([])
  const [templates, setTemplates] = useState<Template[] | null>(null)
  const [cap, setCap] = useState<string>('All')
  const [q, setQ] = useState('')
  const [spaceId, setSpaceId] = useState(initialSpace ?? '')
  const [busy, setBusy] = useState<string>()
  const [agent, setAgent] = useState<AgentPath | null>(begin === 'devin' || begin === 'own' ? begin : null)
  const [importing, setImporting] = useState(begin === 'import')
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

  const fromDraft = async (jobId: string) => {
    const p = await api.applyCompose(jobId)
    onClose()
    navigate(`/edit/${p.id}`)
  }

  const fromAgent = async (html: string, title: string) => {
    if (!spaceId) throw new Error('Choose a product first')
    // the page may say what it is about and which tags it carries, in its own head
    const about = htmlMeta(html)
    const p = await api.createPage({ spaceId, title, summary: about.summary })
    await api.saveDraft(p.id, {
      content: { ...p.draft, title: title || p.draft.title, blocks: [{ id: Math.random().toString(36).slice(2, 10), type: 'html', markdown: html }] },
      tags: about.tags.length > 0 ? about.tags : undefined,
    })
    onClose()
    navigate(`/edit/${p.id}`)
  }

  return (
    <Modal onClose={onClose} width="max-w-4xl" panelClassName="h-[80vh]">
      <div className="flex items-start justify-between gap-4 border-b border-stroke-light px-6 pt-5 pb-4">
        <div>
          <h2 className="text-title3 font-semibold">New page</h2>
          <p className="mt-0.5 text-footnote text-tertiary">
            {agent === 'devin' ? 'Say what the page should show. Devin builds it from your live APIs, and you check it before it is created.'
              : agent === 'own' ? 'Your agent builds the page. The portal gives it the look and the live APIs.'
              : importing ? 'Bring a document you already have. It opens as a draft you can edit, and nothing is published until you say so.'
              : 'Four ways to start. Every one opens in the editor, and nothing is published until you say so.'}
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

      {importing ? <ImportDocs space={spaces.find((s) => s.id === spaceId)} onBack={() => setImporting(false)} onClose={onClose} />
        : agent ? <AgentKit key={agent} choose={false} spaceId={spaceId} initial={agent} useLabel="Create page" onUse={fromAgent} onUseDraft={fromDraft} onBack={() => setAgent(null)} /> : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-3 px-6 pt-5 sm:grid-cols-2">
            <StartCard icon="plus" title={busy === 'blank' ? 'Creating…' : 'Blank page'} hint="Type like a document. Press + for live data." onClick={() => start()} disabled={!!busy} />
            <StartCard icon="wand" title="Describe it" hint="Devin builds the page from your APIs." onClick={() => setAgent('devin')} disabled={!!busy} />
            <StartCard icon="sparkle" title="Use your own AI agent" hint="Copilot or any agent, with the portal skill." onClick={() => setAgent('own')} disabled={!!busy} />
            <StartCard icon="doc" title="Bring a document" hint="Markdown, HTML or a Confluence page becomes a draft." onClick={() => setImporting(true)} disabled={!!busy} />
          </div>

          <div className="mt-8 flex items-center gap-3 px-6">
            <h3 className="text-body font-semibold">Or copy a page that works</h3>
            <div className="flex-1" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages" aria-label="Search pages to copy" className="field w-56" />
          </div>
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto px-6" role="tablist" aria-label="What the page shows">
            {caps.map((c) => (
              <button key={c} role="tab" aria-selected={cap === c} onClick={() => setCap(c)}
                className={cx('shrink-0 rounded-full px-3 py-1 text-footnote whitespace-nowrap transition', cap === c ? 'bg-primary text-surface' : 'bg-surface-secondary text-secondary hover:text-primary')}>
                {c}
              </button>
            ))}
          </div>

          <div className="grid auto-rows-min grid-cols-1 gap-3 p-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates === null && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[132px] rounded-xl" />)}
            {shown.map((t) => (
              <button key={t.pageId} onClick={() => start(t.pageId)} disabled={!!busy}
                className="group flex min-h-[132px] flex-col rounded-xl border border-stroke-light p-4 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
                <div className="flex items-center gap-1.5 text-caption text-tertiary">
                  <span>{t.spaceIcon}</span> {t.spaceName}
                </div>
                <div className="mt-1.5 text-body font-semibold leading-snug">{busy === t.pageId ? 'Creating…' : t.title}</div>
                {t.summary && <div className="mt-1 line-clamp-2 text-footnote text-secondary">{t.summary}</div>}
                <div className="mt-auto flex flex-wrap gap-1 pt-3">
                  {t.capabilities.slice(0, 3).map((c) => (
                    <span key={c} className={cx('rounded-full px-2 py-0.5 text-caption2', c === cap ? 'bg-accent text-white' : 'bg-surface-secondary text-secondary')}>{c}</span>
                  ))}
                  {t.capabilities.length > 3 && <span className="px-1 text-caption2 text-tertiary">+{t.capabilities.length - 3}</span>}
                </div>
              </button>
            ))}
            {templates !== null && shown.length === 0 && (
              <div className="col-span-full py-10 text-center text-footnote text-tertiary">No pages match. Try another filter.</div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

function StartCard({ icon, title, hint, onClick, disabled }: { icon: 'plus' | 'wand' | 'sparkle' | 'doc'; title: string; hint: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="group flex items-start gap-3 rounded-xl border border-stroke-light p-4 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-tint text-accent transition group-hover:bg-accent group-hover:text-white">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0">
        <span className="block text-body font-semibold">{title}</span>
        <span className="mt-0.5 block text-footnote text-secondary">{hint}</span>
      </span>
    </button>
  )
}
