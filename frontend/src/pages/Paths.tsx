import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useConfirm } from '../components/Confirm'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { nextStep, ON_PATH, openSteps, progress, usePathProgress } from '../lib/pathProgress'
import type { LearningPath, PageSummary, PathStep, Space } from '../types'
import { NotFound } from './NotFound'

const stepUrl = (path: LearningPath, s: PathStep) => `/s/${s.spaceSlug}/${s.slug}?${ON_PATH}=${encodeURIComponent(path.slug)}`
const length = (path: LearningPath) => {
  const n = openSteps(path).length
  return `${n} ${n === 1 ? 'page' : 'pages'}${n > 0 ? ` · about ${path.minutes} min` : ''}`
}

/** One path as a card: what it is, how long it takes, and how far this reader has got. */
export function PathCard({ path }: { path: LearningPath }) {
  const [done] = usePathProgress(path.id)
  const p = progress(path, done)
  const started = p.done > 0
  const finished = p.total > 0 && p.done === p.total
  return (
    <Link to={`/paths/${path.slug}`} data-path-card={path.slug}
      className="group relative flex flex-col rounded-xl border border-stroke-light bg-surface/80 p-5 shadow-card backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-accent-tint text-accent"><Icon name="signpost" size={22} /></div>
      <div className="text-[17px] font-semibold tracking-tight">{path.title}</div>
      {path.summary && <div className="mt-1 line-clamp-2 text-footnote text-secondary">{path.summary}</div>}
      <div className="mt-auto pt-4">
        {started && (
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-surface-secondary">
            <div className="h-full rounded-full bg-healthy transition-all" style={{ width: `${(100 * p.done) / p.total}%` }} />
          </div>
        )}
        <div className="text-caption text-tertiary">
          {finished ? 'Finished' : started ? `${p.done} of ${p.total} done` : length(path)}
        </div>
      </div>
      <Icon name="arrow-right" size={16} className="absolute top-5 right-5 text-tertiary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
    </Link>
  )
}

/** Every path, and the way to make a new one. */
export function PathsIndex() {
  const [paths, setPaths] = useState<LearningPath[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string>()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'Paths · Engineering Portal'
    api.paths().then(setPaths).catch(() => setPaths([]))
  }, [])

  const create = async () => {
    try {
      const p = await api.createPath({ title, steps: [] })
      navigate(`/paths/${p.slug}?edit=1`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <main className="animate-fade-in mx-auto max-w-5xl px-5 pt-10 pb-24 sm:px-6 sm:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">Paths</h1>
          <p className="mt-3 max-w-xl text-title3 leading-snug text-secondary">Pages to read in order. Start one on your first day and pick it up where you left off.</p>
        </div>
        {!adding && <button onClick={() => setAdding(true)} className="btn btn-primary" data-new-path><Icon name="plus" size={14} /> New path</button>}
      </div>

      {adding && (
        <form onSubmit={(e) => { e.preventDefault(); void create() }} className="animate-fade-in mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-stroke-light bg-surface p-5 shadow-card">
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-caption font-medium text-secondary">What is the path called?</span>
            <input autoFocus className="field w-full" value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined) }} placeholder="Your first week" />
          </label>
          <button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={!title.trim()}>Create and add pages</button>
          {error && <p role="alert" className="w-full text-footnote text-critical">{error}</p>}
        </form>
      )}

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paths === null && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
        {paths?.map((p) => <PathCard key={p.id} path={p} />)}
      </div>
      {paths?.length === 0 && !adding && (
        <div className="rounded-2xl border border-dashed border-stroke px-6 py-10 text-center">
          <div className="text-[17px] font-semibold">No paths yet</div>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-secondary">A path is the pages a new joiner should read, in order. Make the first one from pages you already have.</p>
        </div>
      )}
    </main>
  )
}

/** One path: its steps with this reader's progress, and the way to change it. */
export function PathPage() {
  const { path: slug = '' } = useParams()
  const [path, setPath] = useState<LearningPath | null>(null)
  const [missing, setMissing] = useState(false)
  const [editing, setEditing] = useState(() => new URLSearchParams(window.location.search).has('edit'))
  const [done, mark] = usePathProgress(path?.id)
  const navigate = useNavigate()

  useEffect(() => {
    setPath(null)
    setMissing(false)
    api.path(slug).then((p) => {
      setPath(p)
      document.title = `${p.title} · Engineering Portal`
    }).catch(() => setMissing(true))
  }, [slug])

  if (missing) return <NotFound message="This path does not exist." />
  if (!path) return <div className="mx-auto max-w-[760px] space-y-4 px-5 pt-16"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-6 w-1/2" /><Skeleton className="mt-10 h-64" /></div>

  if (editing)
    return (
      <PathEditor
        path={path}
        onDone={(p) => {
          setEditing(false)
          if (!p) return navigate('/paths')
          setPath(p)
          navigate(`/paths/${p.slug}`, { replace: true })
        }}
      />
    )

  const steps = openSteps(path)
  const p = progress(path, done)
  const next = nextStep(path, done)
  const finished = p.total > 0 && p.done === p.total

  return (
    <main className="animate-fade-in mx-auto max-w-[760px] px-5 pt-10 pb-24 sm:pt-16">
      <Link to="/paths" className="inline-flex items-center gap-1.5 text-footnote text-tertiary hover:text-secondary"><Icon name="signpost" size={14} /> Paths</Link>
      <h1 className="mt-1 text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">{path.title}</h1>
      {path.summary && <p className="mt-3 text-title3 leading-snug text-secondary">{path.summary}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        {steps.length > 0 && (
          <Link to={stepUrl(path, next ?? steps[0])} className="btn btn-primary" data-path-start>
            {finished ? 'Read it again' : p.done > 0 ? 'Continue' : 'Start'} <Icon name="arrow-right" size={14} />
          </Link>
        )}
        <span className="text-footnote text-tertiary">{length(path)}</span>
        {p.total > 0 && (
          <span data-path-progress className="inline-flex items-center gap-2 text-footnote text-tertiary" title="Kept in this browser">
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-secondary">
              <span className="block h-full rounded-full bg-healthy transition-all" style={{ width: `${(100 * p.done) / p.total}%` }} />
            </span>
            {finished ? 'All done' : `${p.done} of ${p.total} done`}
          </span>
        )}
        <button onClick={() => setEditing(true)} className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-footnote text-secondary hover:bg-surface-secondary hover:text-primary">
          <Icon name="pencil" size={13} /> Edit
        </button>
      </div>

      {steps.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-stroke px-6 py-10 text-center">
          <div className="text-[17px] font-semibold">No pages in this path yet</div>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-secondary">Add the pages a new joiner should read, in the order they should read them.</p>
          <button onClick={() => setEditing(true)} className="btn btn-primary mt-4">Add pages</button>
        </div>
      ) : (
        <ol className="mt-10 overflow-hidden rounded-xl border border-stroke-light">
          {steps.map((s, i) => {
            const isDone = done.includes(s.pageId)
            const isNext = !finished && next?.pageId === s.pageId
            return (
              <li key={s.pageId} data-path-step={s.slug} className={cx('flex items-center gap-4 px-4 py-3.5', i > 0 && 'border-t border-stroke-light', isNext && 'bg-accent-tint/50')}>
                <button
                  onClick={() => mark(s.pageId, !isDone)}
                  aria-pressed={isDone}
                  aria-label={isDone ? `Mark "${s.title}" as not done` : `Mark "${s.title}" as done`}
                  title={isDone ? 'Done. Press to undo.' : 'Mark as done'}
                  className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-footnote font-semibold transition',
                    isDone ? 'bg-healthy text-white' : 'border border-stroke text-secondary hover:border-healthy hover:text-healthy')}
                >
                  {isDone ? <Icon name="check" size={15} strokeWidth={2.4} /> : i + 1}
                </button>
                <Link to={stepUrl(path, s)} className="group min-w-0 flex-1">
                  <span className={cx('block truncate text-body font-medium group-hover:underline', isDone && 'text-secondary')}>{s.title}</span>
                  <span className="block truncate text-footnote text-tertiary">{s.note || s.summary || s.spaceName}</span>
                </Link>
                <span className="hidden shrink-0 text-caption text-tertiary sm:block">{s.spaceName} · {s.minutes} min</span>
              </li>
            )
          })}
        </ol>
      )}
      {steps.length > 0 && <p className="mt-3 text-caption text-tertiary">Your progress is kept in this browser.</p>}
    </main>
  )
}

interface EditStep { pageId: string; title: string; spaceName: string; note: string; published: boolean }

function PathEditor({ path, onDone }: { path: LearningPath; onDone: (p: LearningPath | null) => void }) {
  const [title, setTitle] = useState(path.title)
  const [summary, setSummary] = useState(path.summary ?? '')
  const [steps, setSteps] = useState<EditStep[]>(() => path.steps.map((s) => ({ pageId: s.pageId, title: s.title, spaceName: s.spaceName, note: s.note ?? '', published: s.published })))
  const [pages, setPages] = useState<PageSummary[]>([])
  const [spaces, setSpaces] = useState<Space[]>([])
  const [find, setFind] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const confirm = useConfirm()

  useEffect(() => {
    api.allPages().then(setPages).catch(() => {})
    api.spaces().then(setSpaces).catch(() => {})
  }, [])

  const spaceName = (id: string) => spaces.find((s) => s.id === id)?.name ?? ''
  const offers = useMemo(() => {
    const q = find.trim().toLowerCase()
    return pages
      .filter((p) => p.published && !steps.some((s) => s.pageId === p.id))
      .filter((p) => !q || `${p.title} ${spaceName(p.spaceId)}`.toLowerCase().includes(q))
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, q ? 8 : 5)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages, spaces, steps, find])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    setSteps((s) => arrayMove(s, s.findIndex((x) => x.pageId === e.active.id), s.findIndex((x) => x.pageId === e.over!.id)))
  }

  const save = async () => {
    setBusy(true)
    try {
      onDone(await api.updatePath(path.id, { title, summary: summary.trim() || undefined, steps: steps.map((s) => ({ pageId: s.pageId, note: s.note.trim() || undefined })) }))
      toast({ text: 'Path saved', tone: 'ok' })
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }
  const remove = async () => {
    if (!(await confirm({ title: `Delete the path “${path.title}”?`, message: 'The pages in it stay where they are. Only the path goes.', action: 'Delete' }))) return
    await api.deletePath(path.id)
    toast({ text: 'Path deleted', tone: 'ok' })
    onDone(null)
  }

  return (
    <main className="animate-fade-in mx-auto max-w-[760px] px-5 pt-10 pb-32 sm:pt-16" data-path-editor>
      <div className="text-footnote text-tertiary">Editing a path</div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Path name" aria-label="Path name"
        className="no-focus-ring mt-1 block w-full bg-transparent text-[40px] leading-[1.1] font-semibold tracking-[-0.03em] outline-none placeholder:text-tertiary/70" />
      <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} placeholder="One or two sentences on who this is for and where it leaves them" aria-label="What the path is for"
        className="no-focus-ring mt-3 block w-full resize-none bg-transparent text-title3 leading-snug text-secondary outline-none placeholder:text-tertiary/70" />

      <div className="mt-8 text-footnote font-semibold">Pages, in reading order</div>
      {steps.length === 0 && <p className="mt-2 text-footnote text-tertiary">None yet. Add the first one below.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={steps.map((s) => s.pageId)} strategy={verticalListSortingStrategy}>
          <div className="mt-3 space-y-2">
            {steps.map((s, i) => (
              <StepRow key={s.pageId} step={s} index={i}
                onNote={(note) => setSteps((all) => all.map((x) => (x.pageId === s.pageId ? { ...x, note } : x)))}
                onRemove={() => setSteps((all) => all.filter((x) => x.pageId !== s.pageId))} />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="mt-6 rounded-2xl bg-surface-secondary p-4">
        <label className="flex items-center gap-2 rounded-full border border-stroke-light bg-surface px-3.5 py-2 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-tint">
          <Icon name="search" size={15} className="text-tertiary" />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a page to add" aria-label="Find a page to add"
            className="no-focus-ring min-w-0 flex-1 bg-transparent text-footnote outline-none placeholder:text-tertiary" />
        </label>
        <div className="mt-2">
          {offers.map((p) => (
            <button key={p.id} data-add-step={p.slug}
              onClick={() => { setSteps((all) => [...all, { pageId: p.id, title: p.title, spaceName: spaceName(p.spaceId), note: '', published: true }]); setFind('') }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface">
              <Icon name="plus" size={14} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate text-footnote font-medium">{p.title}</span>
              <span className="shrink-0 text-caption text-tertiary">{spaceName(p.spaceId)}</span>
            </button>
          ))}
          {offers.length === 0 && <p className="px-3 py-2 text-footnote text-tertiary">{find.trim() ? `No published page matches “${find}”.` : 'Every published page is already in this path.'}</p>}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stroke-light bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-[760px] items-center gap-2 px-5 py-3">
          <button onClick={remove} className="rounded-full px-3 py-1.5 text-footnote text-critical hover:bg-critical-tint">Delete path</button>
          <div className="flex-1" />
          <button onClick={() => onDone(path)} className="btn">Cancel</button>
          <button onClick={save} disabled={busy || !title.trim()} className="btn btn-primary">{busy ? 'Saving…' : 'Save path'}</button>
        </div>
      </div>
    </main>
  )
}

function StepRow({ step, index, onNote, onRemove }: { step: EditStep; index: number; onNote: (n: string) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: step.pageId })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-edit-step
      className={cx('flex items-center gap-2 rounded-xl border border-stroke-light bg-surface px-2 py-2.5', isDragging && 'z-30 opacity-80 shadow-lg')}>
      <button ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move step ${index + 1}`} title="Drag to reorder"
        className="flex h-7 w-7 shrink-0 cursor-grab items-center justify-center rounded-md text-tertiary hover:bg-surface-secondary hover:text-primary active:cursor-grabbing">
        <Icon name="grip" size={16} />
      </button>
      <span className="w-5 shrink-0 text-center text-footnote font-semibold text-tertiary">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-footnote font-medium">
          {step.title} <span className="font-normal text-tertiary">· {step.spaceName}{step.published ? '' : ' · not published yet'}</span>
        </div>
        <input value={step.note} onChange={(e) => onNote(e.target.value)} placeholder="Why read this? (optional, one line)" aria-label={`Note for ${step.title}`}
          className="no-focus-ring mt-0.5 w-full bg-transparent text-footnote text-secondary outline-none placeholder:text-tertiary" />
      </div>
      <button onClick={onRemove} aria-label={`Take ${step.title} out of the path`} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary hover:text-critical">
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}
