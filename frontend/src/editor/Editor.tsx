import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FreshnessRing } from '../components/FreshnessRing'
import { LiveBlock } from '../components/LiveBlock'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Drawer, PopoverPanel } from '../components/ui/Overlay'
import { Skeleton } from '../components/ui/Skeleton'
import { useDismiss } from '../hooks/useDismiss'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { NotFound } from '../pages/NotFound'
import { PageSettings, type PageMeta } from '../studio/PageSettings'
import { PublishButton } from '../studio/Studio'
import type { Block, Connection, Page, PageContent, PageFreshness, Space } from '../types'
import { VIEW } from '../views/catalog'
import { Inserter } from './Inserter'
import { isText, type Insert, type StartAs } from './inserts'
import { isTypedTable } from '../lib/typedTable'
import { StaticTable } from './StaticTable'
import { HtmlFrame } from '../views/HtmlFrame'
import { BlockPanel } from './LivePanel'
import { RichText } from './RichText'
import { isImage, pickImage, uploadImage } from './uploads'

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'
const newId = () => Math.random().toString(36).slice(2, 10)

/**
 * The page editor. The page looks the way readers will see it, and you change it right there:
 * type into text, drag blocks by their handle, press + to add. Live views are set up in a
 * side panel with plain choices; the full API tools are one click away for people who want them.
 */
export function Editor() {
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
  const [settings, setSettings] = useState(false)
  const [focusId, setFocusId] = useState<string>()
  const [startAs, setStartAs] = useState<{ id: string; as: StartAs }>()
  const selected = params.get('block') ?? undefined
  const select = useCallback((id?: string) => setParams(id ? { block: id } : {}, { replace: true }), [setParams])

  useEffect(() => {
    api.page(pageId).then((p) => {
      setPage(p)
      setContent(p.draft)
      // the address is left out on purpose: it is only sent once the author changes it, so until
      // then the server keeps it in step with the title
      setMeta({ section: p.section, owner: p.owner, reviewBy: p.reviewBy, order: p.order })
      document.title = `${p.draft.title || 'Untitled page'} · Editing`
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
    }, 700)
    return () => clearTimeout(t)
  }, [content, meta, pageId])

  const flush = async () => {
    if (!content) return
    setSave('saving')
    const p = await api.saveDraft(pageId, { content, ...meta })
    setPage(p)
    setSave('saved')
    return p
  }

  const space = spaces.find((s) => s.id === page?.spaceId)

  const publish = async (note: string) => {
    try {
      await flush()
      const p = await api.publish(pageId, note)
      setPage(p)
      toast({
        text: `Published. Readers see version ${p.version} now.`,
        tone: 'ok',
        action: space ? { label: 'View page', onClick: () => navigate(`/s/${space.slug}/${p.slug}`) } : undefined,
      })
      setTimeout(() => api.pageFreshness(pageId).then(setFresh).catch(() => {}), 1500)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    }
  }

  // ---- block operations -----------------------------------------------------------------
  const setBlocks = (f: (bs: Block[]) => Block[]) => setContent((c) => (c ? { ...c, blocks: f(c.blocks) } : c))
  const updateBlock = (b: Block) => setBlocks((bs) => bs.map((x) => (x.id === b.id ? b : x)))
  const insertAt = (index: number, b: Block) => setBlocks((bs) => [...bs.slice(0, index), b, ...bs.slice(index)])

  const add = async (ins: Insert, index: number) => {
    const base = ins.make()
    if (ins.image) {
      const file = await pickImage()
      if (!file) return
      try {
        const url = await uploadImage(file)
        insertAt(index, { id: newId(), ...base, markdown: `![${file.name.replace(/\.[^.]+$/, '')}](${url})` })
        // an image has no settings, so the panel of whatever was selected before steps aside
        select(undefined)
      } catch (e) {
        toast({ text: (e as Error).message, tone: 'error' })
      }
      return
    }
    const b: Block = { id: newId(), ...base }
    // a typed table brings its own rows; every other data view starts by asking where its data comes from
    if (VIEW[b.type]?.live && b.type !== 'prose' && b.type !== 'callout' && !isTypedTable(b))
      b.query = { connectionId: connections[0]?.id ?? '', method: 'GET', path: '', params: {} }
    insertAt(index, b)
    if (b.query || b.type === 'callout' || b.type === 'html') select(b.id)
    else select(undefined)
    setFocusId(b.id)
    setStartAs(ins.startAs ? { id: b.id, as: ins.startAs } : undefined)
  }

  const remove = (id: string) => {
    if (!content) return
    const index = content.blocks.findIndex((b) => b.id === id)
    const gone = content.blocks[index]
    setBlocks((bs) => bs.filter((b) => b.id !== id))
    if (selected === id) select(undefined)
    toast({ text: 'Block deleted', tone: 'ok', action: { label: 'Undo', onClick: () => insertAt(index, gone) } })
  }
  const duplicate = (id: string) => {
    if (!content) return
    const index = content.blocks.findIndex((b) => b.id === id)
    insertAt(index + 1, { ...structuredClone(content.blocks[index]), id: newId() })
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    setBlocks((bs) => arrayMove(bs, bs.findIndex((b) => b.id === e.active.id), bs.findIndex((b) => b.id === e.over!.id)))
  }

  // files dropped on the page, outside any text, become image blocks at the end
  const onCanvasDrop = (e: React.DragEvent) => {
    const files = Array.from(e.dataTransfer.files).filter(isImage)
    if (files.length === 0 || e.defaultPrevented) return
    e.preventDefault()
    files.forEach((f) =>
      uploadImage(f)
        .then((url) => setBlocks((bs) => [...bs, { id: newId(), type: 'prose', markdown: `![${f.name.replace(/\.[^.]+$/, '')}](${url})` }]))
        .catch((err: Error) => toast({ text: err.message, tone: 'error' })),
    )
  }

  const openTools = async (blockId?: string) => {
    await flush()
    navigate(`/studio/${pageId}${blockId ? `?block=${blockId}` : ''}`)
  }

  if (missing) return <NotFound message="This page does not exist." />
  if (!page || !content)
    return (
      <div className="mx-auto max-w-[760px] space-y-4 p-10">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-8 h-64" />
      </div>
    )

  const vars = Object.fromEntries(content.variables.map((v) => [v.name, v.defaultValue ?? '']))
  const current = content.blocks.find((b) => b.id === selected)
  const showPanel = current && !isTypedTable(current) && (!isText(current) || current.type === 'callout')
  const readerUrl = space && page.published ? `/s/${space.slug}/${page.slug}` : undefined
  const unpublished = !page.published || JSON.stringify(page.published) !== JSON.stringify(page.draft)

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-stroke-light px-4">
        <Link to={readerUrl ?? (space ? `/s/${space.slug}` : '/')} className="rounded-full p-1.5 text-secondary hover:bg-surface-secondary" aria-label="Done">
          <Icon name="arrow-left" size={18} />
        </Link>
        <div className="min-w-0 truncate text-footnote text-tertiary">
          {space ? `${space.name} / ` : ''}<span className="font-medium text-primary">{content.title || 'Untitled page'}</span>
        </div>
        <div className="flex-1" />
        {fresh && page.published && (
          <span className="hidden items-center gap-1.5 text-caption text-tertiary md:inline-flex" title={fresh.issues.join('\n') || 'All good'}>
            <FreshnessRing score={fresh.score} level={fresh.level} size={16} /> {fresh.score}
          </span>
        )}
        <span className="w-24 text-right text-caption text-tertiary">
          {save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Editing' : save === 'error' ? <span className="text-critical">Not saved</span> : unpublished ? 'Draft saved' : 'Published'}
        </span>
        <MoreMenu onSettings={() => setSettings(true)} onTools={() => openTools(selected)} readerUrl={readerUrl} />
        <PublishButton disabled={!unpublished && save === 'saved'} onPublish={publish} first={!page.published} />
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto" onDragOver={(e) => e.preventDefault()} onDrop={onCanvasDrop} onClick={(e) => e.target === e.currentTarget && select(undefined)}>
          <article className="mx-auto max-w-[760px] px-6 pt-14 pb-40 sm:px-0" onClick={(e) => e.target === e.currentTarget && select(undefined)}>
            <AutoText
              value={content.title}
              onChange={(title) => setContent({ ...content, title })}
              placeholder="Page title"
              className="text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]"
            />
            <AutoText
              value={content.summary ?? ''}
              onChange={(summary) => setContent({ ...content, summary })}
              placeholder="One sentence on what this page is for"
              className="mt-3 text-title3 leading-snug text-secondary"
            />

            {content.variables.length > 0 && (
              <button onClick={() => setSettings(true)} className="mt-6 flex flex-wrap gap-2 text-left">
                {content.variables.map((v) => (
                  <span key={v.name} className="inline-flex items-center gap-2 rounded-full border border-stroke-light bg-surface-secondary py-1 pr-3 pl-3.5 text-footnote">
                    <span className="text-tertiary">{v.label || v.name}</span>
                    <span className="font-medium">{v.defaultValue || 'any'}</span>
                  </span>
                ))}
              </button>
            )}

            <div className="mt-8">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={content.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                  <Inserter onPick={(i) => add(i, 0)} />
                  {content.blocks.map((b, i) => (
                    <div key={b.id}>
                      <CanvasBlock
                        block={b}
                        vars={vars}
                        selected={selected === b.id}
                        autoFocus={focusId === b.id}
                        startAs={startAs?.id === b.id ? startAs.as : undefined}
                        onSelect={() => select(b.id)}
                        onChange={updateBlock}
                        onDelete={() => remove(b.id)}
                        onDuplicate={() => duplicate(b.id)}
                        onTools={() => openTools(b.id)}
                        onError={(m) => toast({ text: m, tone: 'error' })}
                      />
                      <Inserter onPick={(ins) => add(ins, i + 1)} />
                    </div>
                  ))}
                </SortableContext>
              </DndContext>
              <div className="mt-6">
                <Inserter variant="big" onPick={(i) => add(i, content.blocks.length)} />
              </div>
            </div>
          </article>
        </main>

        {showPanel && current && (
          <BlockPanel
            key={current.id}
            block={current}
            onChange={updateBlock}
            connections={connections}
            variables={content.variables}
            onVariables={(variables) => setContent((c) => (c ? { ...c, variables } : c))}
            onOpenTools={() => openTools(current.id)}
            onClose={() => select(undefined)}
            spaceId={page.spaceId}
          />
        )}
      </div>

      {settings && (
        <Drawer onClose={() => setSettings(false)} width="max-w-2xl">
          <div className="flex h-12 items-center justify-between border-b border-stroke-light px-5">
            <span className="text-footnote font-semibold">Page settings</span>
            <button onClick={() => setSettings(false)} className="rounded-full p-1 text-tertiary hover:bg-surface-secondary" aria-label="Close"><Icon name="close" size={16} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <PageSettings content={content} meta={meta} saved={page} onContent={setContent} onMeta={setMeta}
              versions={() => api.versions(pageId)} freshness={fresh} onSelectBlock={(id) => { setSettings(false); select(id) }} />
          </div>
        </Drawer>
      )}
    </div>
  )
}

function CanvasBlock({ block, vars, selected, autoFocus, startAs, onSelect, onChange, onDelete, onDuplicate, onTools, onError }: {
  block: Block
  vars: Record<string, string>
  selected: boolean
  autoFocus: boolean
  startAs?: StartAs
  onSelect: () => void
  onChange: (b: Block) => void
  onDelete: () => void
  onDuplicate: () => void
  onTools: () => void
  onError: (m: string) => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id })
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useDismiss(menuRef, menu, () => setMenu(false))
  const text = isText(block)
  const typed = isTypedTable(block)

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx('editor-block group/blk relative rounded-xl', isDragging && 'z-30 opacity-80 shadow-lg')}
    >
      {/* handle: drag to move, click for actions */}
      <div ref={menuRef} className={cx('absolute top-0.5 -left-11 transition-opacity', menu || selected ? 'opacity-100' : 'opacity-0 group-hover/blk:opacity-100')}>
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          onClick={() => setMenu((m) => !m)}
          className="flex h-7 w-7 cursor-grab items-center justify-center rounded-md text-tertiary hover:bg-surface-secondary hover:text-primary active:cursor-grabbing"
          aria-label="Drag to move, click for options"
          title="Drag to move · Click for options"
        >
          <Icon name="grip" size={16} />
        </button>
        {menu && (
          <PopoverPanel className="absolute top-full left-0 z-40 mt-1 w-48 p-1">
            {!text && !typed && <MenuItem icon="sliders" label="Settings" onClick={() => { setMenu(false); onSelect() }} />}
            {typed && block.options?.keepTyped === true && (
              <MenuItem icon="pulse" label="Look for a matching API" onClick={() => { setMenu(false); onChange({ ...block, options: { ...block.options, keepTyped: undefined } }) }} />
            )}
            {block.type === 'callout' && <MenuItem icon="sliders" label="Change kind" onClick={() => { setMenu(false); onSelect() }} />}
            <MenuItem icon="copy" label="Duplicate" onClick={() => { setMenu(false); onDuplicate() }} />
            {!text && !typed && block.type !== 'html' && <MenuItem icon="command" label="Open in API tools" onClick={() => { setMenu(false); onTools() }} />}
            <MenuItem icon="trash" label="Delete" danger onClick={() => { setMenu(false); onDelete() }} />
          </PopoverPanel>
        )}
      </div>

      {text ? (
        block.type === 'callout' ? (
          <CalloutEditor block={block} onChange={onChange} onSelect={onSelect} selected={selected} autoFocus={autoFocus} onError={onError} />
        ) : (
          <div className="py-1">
            <RichText markdown={block.markdown ?? ''} onChange={(markdown) => onChange({ ...block, markdown })} autoFocus={autoFocus} startAs={startAs} onError={onError}
              placeholder="Write something, or press + for images, steps and live data" />
          </div>
        )
      ) : typed ? (
        <StaticTable block={block} onChange={onChange} autoFocus={autoFocus} />
      ) : block.type === 'html' ? (
        <HtmlCanvas block={block} vars={vars} selected={selected} onSelect={onSelect} onChange={onChange} onError={onError} />
      ) : (
        <div
          onClick={onSelect}
          className={cx('relative -mx-3 cursor-pointer rounded-xl px-3 py-3 transition', selected ? 'ring-2 ring-accent' : 'hover:ring-1 hover:ring-stroke')}
        >
          {block.query?.path || block.type === 'terminal' ? (
            <div className="pointer-events-none">
              <LiveBlock block={block} vars={vars} bare />
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-stroke px-4 py-6 text-secondary">
              <Icon name={VIEW[block.type]?.icon ?? 'grid'} size={20} className="text-accent" />
              <div>
                <div className="text-body font-medium">{block.title || VIEW[block.type]?.label}</div>
                <div className="text-footnote text-tertiary">Choose where its data comes from in the panel on the right.</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** An HTML block on the canvas: live preview, clickable to select; interactive once selected. */
function HtmlCanvas({ block, vars, selected, onSelect, onChange, onError }: {
  block: Block
  vars: Record<string, string>
  selected: boolean
  onSelect: () => void
  onChange: (b: Block) => void
  onError: (m: string) => void
}) {
  const [over, setOver] = useState(false)
  const html = block.markdown ?? ''
  const onDrop = (e: React.DragEvent) => {
    const f = e.dataTransfer.files[0]
    if (!f) return
    e.preventDefault()
    e.stopPropagation()
    setOver(false)
    if (!/\.html?$/i.test(f.name) && f.type !== 'text/html') return onError('Drop an .html file here.')
    f.text().then((markdown) => onChange({ ...block, markdown }))
  }
  return (
    <div
      onClick={onSelect}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cx('relative -mx-3 rounded-xl px-3 py-3 transition', selected ? 'ring-2 ring-accent' : 'cursor-pointer hover:ring-1 hover:ring-stroke', over && 'ring-2 ring-accent bg-accent-tint')}
    >
      {html.trim() ? (
        <>
          <HtmlFrame html={html} vars={vars} />
          {!selected && <div className="absolute inset-0" aria-hidden />}
        </>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-dashed border-stroke px-4 py-6 text-secondary">
          <Icon name="layers" size={20} className="text-accent" />
          <div>
            <div className="text-body font-medium">HTML</div>
            <div className="text-footnote text-tertiary">Drop the file your AI agent made here, or get the skill for your agent in the panel on the right.</div>
          </div>
        </div>
      )}
    </div>
  )
}

function CalloutEditor({ block, onChange, onSelect, selected, autoFocus, onError }: {
  block: Block
  onChange: (b: Block) => void
  onSelect: () => void
  selected: boolean
  autoFocus: boolean
  onError: (m: string) => void
}) {
  const tone = (block.options?.tone as string) ?? 'info'
  const color = tone === 'success' ? 'healthy' : tone === 'warning' ? 'warning' : tone === 'critical' ? 'critical' : 'neutral'
  const icon = tone === 'warning' || tone === 'critical' ? 'warning' : tone === 'success' ? 'check' : 'info'
  return (
    <div
      onClick={onSelect}
      className={cx('flex gap-3 rounded-lg px-4 py-3.5', selected && 'ring-2 ring-accent')}
      style={{ background: `var(--color-${color}-bg)` }}
    >
      <Icon name={icon} size={20} className="mt-0.5 shrink-0" strokeWidth={1.8} />
      <div className="min-w-0 flex-1 [&_.prose-portal]:text-[15px]">
        <RichText markdown={block.markdown ?? ''} onChange={(markdown) => onChange({ ...block, markdown })} autoFocus={autoFocus} onError={onError} placeholder="A tip, a warning or a note" />
      </div>
    </div>
  )
}

function MenuItem({ icon, label, onClick, danger }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cx('flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-footnote hover:bg-surface-secondary', danger && 'text-critical')}>
      <Icon name={icon} size={15} /> {label}
    </button>
  )
}

function MoreMenu({ onSettings, onTools, readerUrl }: { onSettings: () => void; onTools: () => void; readerUrl?: string }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  return (
    <div ref={ref} className="relative flex items-center gap-1">
      {readerUrl && <Link to={readerUrl} className="hidden rounded-full px-3 py-1.5 text-footnote text-secondary hover:bg-surface-secondary sm:inline">View</Link>}
      <button onClick={onSettings} className="rounded-full px-3 py-1.5 text-footnote text-secondary hover:bg-surface-secondary">Settings</button>
      <button onClick={() => setOpen((o) => !o)} className="rounded-full p-1.5 text-secondary hover:bg-surface-secondary" aria-label="More">
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <PopoverPanel className="absolute top-full right-0 z-40 mt-2 w-60 p-1">
          {readerUrl && <MenuItem icon="doc" label="Download as HTML" onClick={() => { setOpen(false); navigate(`${readerUrl}?export=html`) }} />}
          <MenuItem icon="command" label="API tools (for developers)" onClick={() => { setOpen(false); onTools() }} />
        </PopoverPanel>
      )}
    </div>
  )
}

/** A heading-sized text field that grows with what you type. */
function AutoText({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      className={cx('no-focus-ring block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-tertiary/70', className)}
    />
  )
}

