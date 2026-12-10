import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FreshnessRing } from '../components/FreshnessRing'
import { useToast } from '../components/Toast'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icons'
import { PopoverPanel } from '../components/ui/Overlay'
import { Skeleton } from '../components/ui/Skeleton'
import { useDismiss } from '../hooks/useDismiss'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import type { Block, Connection, Page, PageContent, PageFreshness, Space, ViewType } from '../types'
import { CATALOG, VIEW } from '../views/catalog'
import { NotFound } from '../pages/NotFound'
import { BlockEditor } from './BlockEditor'
import { PageSettings, type PageMeta } from './PageSettings'

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

const newId = () => Math.random().toString(36).slice(2, 10)

/** The authoring workspace. Everything a page is gets edited here; nothing needs a deploy. */
export function Studio() {
  const { pageId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [page, setPage] = useState<Page | null>(null)
  const [missing, setMissing] = useState(false)
  const [content, setContent] = useState<PageContent | null>(null)
  const [meta, setMeta] = useState<PageMeta>({})
  const [spaces, setSpaces] = useState<Space[]>([])
  const [connections, setConnections] = useState<Connection[]>([])
  const [fresh, setFresh] = useState<PageFreshness | null>(null)
  const [save, setSave] = useState<SaveState>('saved')
  const [testVars, setTestVars] = useState<Record<string, string>>({})
  const selected = params.get('block') ?? 'page'
  const select = useCallback((id: string) => setParams(id === 'page' ? {} : { block: id }, { replace: true }), [setParams])

  useEffect(() => {
    api.page(pageId).then((p) => {
      setPage(p)
      setContent(p.draft)
      // the address is left out on purpose: it is only sent once the author changes it, so until
      // then the server keeps it in step with the title
      setMeta({ section: p.section, owner: p.owner, reviewBy: p.reviewBy, order: p.order })
      setTestVars(Object.fromEntries(p.draft.variables.map((v) => [v.name, v.defaultValue ?? ''])))
      document.title = `${p.draft.title} · Studio`
    }).catch(() => setMissing(true))
    api.spaces().then(setSpaces)
    api.connections().then(setConnections)
    api.pageFreshness(pageId).then(setFresh).catch(() => {})
  }, [pageId])

  // ---- autosave -------------------------------------------------------------------------
  const first = useRef(true)
  useEffect(() => {
    if (!content) return
    if (first.current) {
      first.current = false
      return
    }
    setSave('dirty')
    const t = setTimeout(() => {
      setSave('saving')
      api.saveDraft(pageId, { content, ...meta })
        .then((p) => {
          setPage(p)
          setSave('saved')
        })
        .catch(() => setSave('error'))
    }, 800)
    return () => clearTimeout(t)
  }, [content, meta, pageId])

  const space = spaces.find((s) => s.id === page?.spaceId)
  const blocks = content?.blocks ?? []
  const current = blocks.find((b) => b.id === selected)

  const updateBlock = (b: Block) => setContent((c) => (c ? { ...c, blocks: c.blocks.map((x) => (x.id === b.id ? b : x)) } : c))
  const addBlock = (type: ViewType) => {
    const b: Block = {
      id: newId(),
      type,
      ...(type === 'prose' ? { markdown: '' } : {}),
      ...(type === 'callout' ? { markdown: '', options: { tone: 'info' } } : {}),
      ...(VIEW[type].live ? { query: { connectionId: connections[0]?.id ?? '', method: 'GET', path: '', params: {} }, options: { bind: {} } } : {}),
    }
    setContent((c) => {
      if (!c) return c
      const at = c.blocks.findIndex((x) => x.id === selected)
      const next = c.blocks.slice()
      next.splice(at < 0 ? next.length : at + 1, 0, b)
      return { ...c, blocks: next }
    })
    select(b.id)
  }
  const moveBlock = (id: string, d: number) =>
    setContent((c) => {
      if (!c) return c
      const i = c.blocks.findIndex((b) => b.id === id)
      const next = c.blocks.slice()
      const [b] = next.splice(i, 1)
      next.splice(Math.max(0, Math.min(next.length, i + d)), 0, b)
      return { ...c, blocks: next }
    })
  const removeBlock = (id: string) => {
    setContent((c) => (c ? { ...c, blocks: c.blocks.filter((b) => b.id !== id) } : c))
    select('page')
  }

  const flush = async () => {
    if (!content) return
    setSave('saving')
    const p = await api.saveDraft(pageId, { content, ...meta })
    setPage(p)
    setSave('saved')
  }

  const publish = async (note: string) => {
    try {
      await flush()
      const p = await api.publish(pageId, note)
      setPage(p)
      toast({
        text: `Published version ${p.version}`,
        tone: 'ok',
        action: space ? { label: 'View page', onClick: () => navigate(`/s/${space.slug}/${p.slug}`) } : undefined,
      })
      setTimeout(() => api.pageFreshness(pageId).then(setFresh).catch(() => {}), 1500)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    }
  }

  const checkFor = (id: string) => fresh?.blocks.find((c) => c.blockId === id)

  if (missing) return <NotFound message="This page does not exist." />
  if (!page || !content)
    return (
      <div className="space-y-4 p-10">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-96" />
      </div>
    )

  const readerUrl = space && page.published ? `/s/${space.slug}/${page.slug}` : undefined
  const unpublished = !page.published || JSON.stringify(page.published) !== JSON.stringify(page.draft)

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-stroke-light px-4">
        <Link to={`/edit/${pageId}${current ? `?block=${current.id}` : ''}`} className="rounded-full p-1.5 text-secondary hover:bg-surface-secondary" aria-label="Back to the page editor" title="Back to the page editor">
          <Icon name="arrow-left" size={18} />
        </Link>
        <div className="flex min-w-0 items-center gap-2 text-footnote">
          <span className="rounded-full bg-accent-tint px-2 py-0.5 text-caption2 font-semibold tracking-wide text-accent uppercase">API tools</span>
          {space && <span className="truncate text-tertiary">{space.name} /</span>}
          <input
            value={content.title}
            onChange={(e) => setContent({ ...content, title: e.target.value })}
            className="no-focus-ring min-w-0 flex-1 truncate rounded-md bg-transparent px-1 py-0.5 text-[15px] font-semibold outline-none hover:bg-surface-secondary focus:bg-surface-secondary"
          />
        </div>
        <div className="flex-1" />
        {fresh && page.published && (
          <span className="hidden items-center gap-1.5 text-caption text-tertiary md:inline-flex" title={fresh.issues.join('\n') || 'All good'}>
            <FreshnessRing score={fresh.score} level={fresh.level} size={16} /> {fresh.score}
          </span>
        )}
        <span className="w-28 text-right text-caption text-tertiary">
          {save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Editing' : save === 'error' ? <span className="text-critical">Not saved</span> : unpublished ? 'Draft saved' : 'Published'}
        </span>
        {readerUrl && (
          <Link to={readerUrl} className="hidden rounded-full px-3 py-1.5 text-footnote text-secondary hover:bg-surface-secondary sm:inline">View</Link>
        )}
        <PublishButton disabled={!unpublished && save === 'saved'} onPublish={publish} first={!page.published} />
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-64 shrink-0 flex-col border-r border-stroke-light bg-surface-tertiary">
          <div className="flex-1 overflow-y-auto p-3">
            <button
              onClick={() => select('page')}
              className={cx('mb-3 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-footnote', selected === 'page' ? 'bg-surface font-medium shadow-sm' : 'text-secondary hover:bg-surface/60')}
            >
              <Icon name="gear" size={15} /> Page settings
            </button>
            <div className="mb-1.5 px-2.5 text-caption2 font-medium tracking-wide text-tertiary uppercase">Blocks</div>
            <ol className="space-y-0.5">
              {blocks.map((b, i) => {
                const check = checkFor(b.id)
                const bad = check && (check.status === 'BROKEN' || check.status === 'ERROR')
                return (
                  <li key={b.id} className="group relative">
                    <button
                      onClick={() => select(b.id)}
                      className={cx('flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-footnote', selected === b.id ? 'bg-surface font-medium shadow-sm' : 'text-secondary hover:bg-surface/60')}
                    >
                      <Icon name={VIEW[b.type]?.icon ?? 'doc'} size={15} className="shrink-0 text-tertiary" />
                      <span className="min-w-0 flex-1 truncate">{b.title || (b.markdown ? b.markdown.replace(/\{\{\s*(?:data|vars)\.([^}\s]+)\s*}}/g, '$1').replace(/[#*_`>]/g, '').slice(0, 40) : VIEW[b.type]?.label)}</span>
                      {bad && <span className="h-2 w-2 shrink-0 rounded-full bg-warning" title={check.message} />}
                    </button>
                    <div className="absolute top-1.5 right-1 hidden items-center gap-0.5 rounded-md bg-surface px-0.5 shadow-sm group-hover:flex">
                      <button onClick={() => moveBlock(b.id, -1)} disabled={i === 0} className="p-0.5 text-tertiary hover:text-primary" aria-label="Move up"><Icon name="chevron-up" size={13} /></button>
                      <button onClick={() => moveBlock(b.id, 1)} disabled={i === blocks.length - 1} className="p-0.5 text-tertiary hover:text-primary" aria-label="Move down"><Icon name="chevron-down" size={13} /></button>
                      <button onClick={() => removeBlock(b.id)} className="p-0.5 text-tertiary hover:text-critical" aria-label="Delete block"><Icon name="trash" size={13} /></button>
                    </div>
                  </li>
                )
              })}
            </ol>
            <AddBlock onAdd={addBlock} />
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-hidden p-6">
          {selected === 'page' || !current ? (
            <div className="h-full overflow-y-auto">
              <PageSettings content={content} meta={meta} saved={page} hint="Select a block on the left to edit it, or add one." onContent={setContent} onMeta={setMeta}
                versions={() => api.versions(pageId)} freshness={fresh} onSelectBlock={select} />
            </div>
          ) : (
            <BlockEditor
              key={current.id}
              block={current}
              onChange={updateBlock}
              connections={connections}
              variables={content.variables}
              testVars={testVars}
              onTestVar={(n, v) => setTestVars((t) => ({ ...t, [n]: v }))}
            />
          )}
        </main>
      </div>
    </div>
  )
}

function AddBlock({ onAdd }: { onAdd: (t: ViewType) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  return (
    <div ref={ref} className="relative mt-2">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-footnote font-medium text-accent hover:bg-accent-tint">
        <Icon name="plus" size={15} /> Add block
      </button>
      {open && (
        <PopoverPanel className="absolute top-full left-0 mt-1 w-72 p-1.5">
          {CATALOG.map((v) => (
            <button
              key={v.type}
              onClick={() => {
                onAdd(v.type)
                setOpen(false)
              }}
              className="flex w-full items-start gap-3 rounded-md px-2.5 py-2 text-left hover:bg-accent hover:text-white [&:hover_*]:text-white"
            >
              <Icon name={v.icon} size={17} className="mt-0.5 text-tertiary" />
              <span>
                <span className="block text-footnote font-medium">{v.label}</span>
                <span className="block text-caption text-tertiary">{v.description}</span>
              </span>
            </button>
          ))}
        </PopoverPanel>
      )}
    </div>
  )
}

export function PublishButton({ disabled, onPublish, first }: { disabled: boolean; onPublish: (note: string) => void; first: boolean }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const go = () => {
    onPublish(note)
    setNote('')
    setOpen(false)
  }
  return (
    <div ref={ref} className="relative">
      <Button variant="primary" size="sm" disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {first ? 'Publish' : 'Publish changes'}
      </Button>
      {open && (
        <PopoverPanel className="absolute top-full right-0 mt-2 w-80 p-4">
          <div className="text-footnote font-medium">What changed?</div>
          <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()}
            placeholder={first ? 'First version' : 'Added the exemptions timeline'} className="field mt-2" />
          <div className="mt-1.5 text-caption text-tertiary">Readers see the new version at once. The freshness guardian re-baselines every live view.</div>
          <div className="mt-3 flex justify-end">
            <Button variant="primary" size="sm" onClick={go}>Publish</Button>
          </div>
        </PopoverPanel>
      )}
    </div>
  )
}
