import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { FreshnessRing } from '../components/FreshnessRing'
import { GlossaryScope } from '../components/Glossary'
import { LiveBlock } from '../components/LiveBlock'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { download, pageToHtml, settled } from '../lib/exportHtml'
import { cx } from '../lib/cx'
import { formatDate, timeAgo } from '../lib/data'
import { nextStep, ON_PATH, openSteps, progress, usePathProgress } from '../lib/pathProgress'
import { isFavourite, toggleFavourite, visited, type ShelfItem } from '../lib/shelf'
import type { Block, LearningPath, PageFreshness, ReaderPage, Variable } from '../types'
import { isDone, PRIMER_EVENT } from '../views/Terminal'
import { NotFound } from './NotFound'

/**
 * A published page, read live. Variables live in the URL, so any link is a shareable answer.
 * With a preview token it shows the page's draft instead, for a reviewer who was sent the link.
 */
export function Reader({ spaceSlug = '', pageSlug = '', previewToken }: { spaceSlug?: string; pageSlug?: string; previewToken?: string }) {
  const preview = !!previewToken
  const navigate = useNavigate()
  const location = useLocation()
  const [page, setPage] = useState<ReaderPage | null>(null)
  const [missing, setMissing] = useState(false)
  const [fresh, setFresh] = useState<PageFreshness | null>(null)
  const [params, setParams] = useSearchParams()
  const articleRef = useRef<HTMLElement>(null)
  const [exporting, setExporting] = useState(false)
  const toast = useToast()

  const exportHtml = async () => {
    const root = articleRef.current
    if (!root || !page) return
    setExporting(true)
    try {
      await settled(root)
      const html = await pageToHtml(root, page.content.title, window.location.href.replace(/[?&]export=html/, ''))
      download(`${page.page.slug || 'page'}.html`, html)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setExporting(false)
    }
  }

  // /s/space/page?export=html downloads once the live views have loaded (the editor links here)
  useEffect(() => {
    if (!page || params.get('export') !== 'html') return
    const next = new URLSearchParams(params)
    next.delete('export')
    setParams(next, { replace: true })
    void exportHtml()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  useEffect(() => {
    if (previewToken) {
      api.preview(previewToken).then((p) => {
        setPage(p)
        document.title = `${p.content.title} · Draft preview`
      }).catch(() => setMissing(true))
      return
    }
    api.read(spaceSlug, pageSlug).then((p) => {
      // an old link: the page was renamed or moved, so the address bar moves on to where it lives now
      if (p.space.slug !== spaceSlug || p.page.slug !== pageSlug) {
        navigate(`/s/${p.space.slug}/${p.page.slug}${location.search}${location.hash}`, { replace: true })
        return
      }
      setPage(p)
      document.title = `${p.content.title} · Engineering Portal`
      visited(shelfItem(p))
      api.pageFreshness(p.page.id).then(setFresh).catch(() => {})
    }).catch(() => setMissing(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceSlug, pageSlug, previewToken])

  // read as a step of a path: /s/product/page?on-path=<path>
  const pathSlug = preview ? null : params.get(ON_PATH)
  const [path, setPath] = useState<LearningPath | null>(null)
  useEffect(() => {
    setPath(null)
    if (pathSlug) api.path(pathSlug).then(setPath).catch(() => {})
  }, [pathSlug])

  const vars = useMemo(() => {
    const out: Record<string, string> = {}
    for (const v of page?.content.variables ?? []) out[v.name] = params.get(v.name) ?? v.defaultValue ?? ''
    return out
  }, [page, params])

  if (missing) return <NotFound message={preview ? 'This preview link was switched off, or its page was deleted.' : undefined} />
  if (!page)
    return (
      <div className="mx-auto max-w-[720px] space-y-4">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-10 h-40" />
      </div>
    )

  const { content, page: meta } = page
  // a shared block is shown as the block it stands for; one that was deleted leaves no gap
  const blocks = content.blocks
    .map((b): Block | null => (b.type === 'shared' ? shownShared(b, page.shared) : b))
    .filter((b): b is Block => b !== null)
  const checkFor = (blockId: string) => fresh?.blocks.find((b) => b.blockId === blockId)

  const setVars = (values: Record<string, string>) => {
    // build on the latest params, so two quick edits in a row both stick
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [name, value] of Object.entries(values)) {
        const def = content.variables.find((v) => v.name === name)?.defaultValue ?? ''
        if (value === def) next.delete(name)
        else next.set(name, value)
      }
      return next
    }, { replace: true })
  }
  const setVar = (name: string, value: string) => setVars({ [name]: value })

  return (
    <article ref={articleRef} className="animate-fade-in mx-auto max-w-[760px]">
      {preview && (
        <div data-export="skip" role="status" className="mb-8 flex items-start gap-2.5 rounded-xl bg-accent-tint px-4 py-3 text-footnote text-accent">
          <Icon name="eye" size={16} className="mt-0.5 shrink-0" />
          <span>
            <b className="font-semibold">Draft preview.</b> {meta.published ? 'These changes are not published yet.' : 'This page is not published yet.'} You see
            the draft as it is right now; anyone with this link can read it.
          </span>
        </div>
      )}
      {path && <PathBar path={path} pageId={meta.id} />}
      <header>
        <h1 className="text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">{content.title}</h1>
        {content.summary && <p className="mt-3 text-title3 leading-snug text-secondary">{content.summary}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-footnote text-tertiary">
          {fresh && (
            <span className="inline-flex items-center gap-1.5" title={fresh.issues.join('\n') || 'Everything checks out'}>
              <FreshnessRing score={fresh.score} level={fresh.level} size={16} />
              {fresh.level === 'good' ? 'Fresh' : fresh.level === 'warning' ? 'Needs a look' : 'Out of date'}
            </span>
          )}
          {meta.owner && <span>Owned by {meta.owner}</span>}
          <PrimerProgress ids={blocks.filter((b) => b.type === 'terminal').map((b) => b.id)} />
          {meta.updatedAt && <span>Updated {timeAgo(meta.updatedAt)}</span>}
          {!preview && <Star item={shelfItem(page)} />}
          <button data-export="skip" onClick={exportHtml} disabled={exporting} title="Download this page as one HTML file, live data included"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-secondary hover:bg-surface-secondary hover:text-primary">
            <Icon name="arrow-right" size={13} className="rotate-90" /> {exporting ? 'Preparing…' : 'Download HTML'}
          </button>
          <Link data-export="skip" to={`/edit/${meta.id}`} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-secondary hover:bg-surface-secondary hover:text-primary">
            <Icon name="pencil" size={13} /> Edit
          </Link>
        </div>
      </header>

      {content.variables.length > 0 && <VariableBar variables={content.variables} values={vars} onChange={setVar} />}

      <GlossaryScope>
        <div className="mt-10 space-y-12">
          {blocks.map((b) => (
            // a preview shows the draft, which is not published: its live views run as the editor runs them
            <LiveBlock key={b.id} block={b} vars={vars} check={checkFor(b.id)} pageId={preview ? undefined : meta.id} bare={preview} onVars={setVars} />
          ))}
        </div>
      </GlossaryScope>

      {path && <PathNext path={path} pageId={meta.id} />}
      {meta.tags.length > 0 && (
        <div data-export="skip" data-page-tags className="mt-14 flex flex-wrap items-center gap-2">
          {meta.tags.map((t) => (
            <Link key={t} to={`/tags/${encodeURIComponent(t)}`} className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-3 py-1 text-footnote text-secondary transition hover:bg-accent-tint hover:text-accent">
              <Icon name="tag" size={12} /> {t}
            </Link>
          ))}
        </div>
      )}
      {!preview && <PageFooter pageId={meta.id} owner={meta.owner} reviewBy={meta.reviewBy} version={meta.version} tight={meta.tags.length > 0} />}
    </article>
  )
}

function shelfItem(p: ReaderPage): ShelfItem {
  return { id: p.page.id, title: p.content.title, spaceName: p.space.name, spaceSlug: p.space.slug, slug: p.page.slug, at: Date.now() }
}

/** The block a shared reference stands for, under the reference's own id. */
function shownShared(ref: Block, shared?: Record<string, Block>): Block | null {
  const block = shared?.[String(ref.options?.sharedId ?? '')]
  return block ? { ...block, id: ref.id } : null
}

/** Keeps a page on the reader's own shelf, shown on the home page. */
function Star({ item }: { item: ShelfItem }) {
  const [on, setOn] = useState(() => isFavourite(item.id))
  return (
    <button
      data-export="skip"
      data-favourite
      aria-pressed={on}
      onClick={() => setOn(toggleFavourite(item))}
      title={on ? 'Remove from your favourites' : 'Keep this page in your favourites, on the home page'}
      className={cx('ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 hover:bg-surface-secondary', on ? 'text-warning' : 'text-secondary hover:text-primary')}
    >
      <Icon name={on ? 'star-filled' : 'star'} size={14} /> {on ? 'In favourites' : 'Favourite'}
    </button>
  )
}

/** Above a page read as a step of a path: which path, which step, and how far along. */
function PathBar({ path, pageId }: { path: LearningPath; pageId: string }) {
  const [done] = usePathProgress(path.id)
  const steps = openSteps(path)
  const at = steps.findIndex((s) => s.pageId === pageId)
  if (at < 0) return null
  const p = progress(path, done)
  return (
    <div data-export="skip" data-path-bar className="mb-8 flex items-center gap-3 rounded-xl border border-stroke-light px-4 py-2.5 text-footnote">
      <Icon name="signpost" size={16} className="shrink-0 text-accent" />
      <Link to={`/paths/${path.slug}`} className="min-w-0 truncate font-medium hover:underline">{path.title}</Link>
      <span className="shrink-0 text-tertiary">Step {at + 1} of {steps.length}</span>
      <span className="ml-auto hidden h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-surface-secondary sm:block" title={`${p.done} of ${p.total} done`}>
        <span className="block h-full rounded-full bg-healthy transition-all" style={{ width: `${p.total ? (100 * p.done) / p.total : 0}%` }} />
      </span>
    </div>
  )
}

/** Under a step: one button that ticks it and opens the next one. */
function PathNext({ path, pageId }: { path: LearningPath; pageId: string }) {
  const [done, mark] = usePathProgress(path.id)
  const navigate = useNavigate()
  const steps = openSteps(path)
  const at = steps.findIndex((s) => s.pageId === pageId)
  if (at < 0) return null
  const next = nextStep(path, [...done, pageId], pageId)
  const isDoneHere = done.includes(pageId)
  const go = () => {
    mark(pageId, true)
    navigate(next ? `/s/${next.spaceSlug}/${next.slug}?${ON_PATH}=${encodeURIComponent(path.slug)}` : `/paths/${path.slug}`)
  }
  return (
    <div data-export="skip" data-path-next className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface-secondary px-6 py-5">
      <div className="min-w-0">
        <div className="text-caption text-tertiary">{path.title} · step {at + 1} of {steps.length}</div>
        <div className="mt-0.5 truncate text-[17px] font-semibold tracking-tight">{next ? `Next: ${next.title}` : 'That was the last step'}</div>
      </div>
      <button onClick={go} className="btn btn-primary">
        {next ? (isDoneHere ? 'Continue' : 'Done, continue') : 'Finish the path'} <Icon name="arrow-right" size={14} />
      </button>
    </div>
  )
}

/** "3 of 8 steps done" for primers: the reader's own ticks on terminal steps, kept in this browser. */
function PrimerProgress({ ids }: { ids: string[] }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const on = () => tick((n) => n + 1)
    window.addEventListener(PRIMER_EVENT, on)
    return () => window.removeEventListener(PRIMER_EVENT, on)
  }, [])
  if (ids.length < 2) return null
  const done = ids.filter(isDone).length
  return (
    <span className="inline-flex items-center gap-2" title="Tick a step when it works. Kept in this browser.">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-secondary">
        <span className="block h-full rounded-full bg-healthy transition-all" style={{ width: `${(100 * done) / ids.length}%` }} />
      </span>
      {done === ids.length ? 'All steps done' : `${done} of ${ids.length} steps done`}
    </span>
  )
}

function VariableBar({
  variables,
  values,
  onChange,
}: {
  variables: Variable[]
  values: Record<string, string>
  onChange: (name: string, value: string) => void
}) {
  return (
    <div className="mt-8 flex flex-wrap gap-2.5">
      {variables.map((v) => (
        <VariableInput key={v.name} variable={v} value={values[v.name] ?? ''} onCommit={(x) => onChange(v.name, x)} />
      ))}
    </div>
  )
}

function VariableInput({ variable, value, onCommit }: { variable: Variable; value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <label className="flex items-center gap-2 rounded-full border border-stroke-light bg-surface-secondary py-1 pr-1 pl-3.5 transition focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-tint">
      <span className="text-footnote text-tertiary">{variable.label || variable.name}</span>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== value && onCommit(draft)}
        onKeyDown={(e) => e.key === 'Enter' && onCommit(draft)}
        placeholder="any"
        className="no-focus-ring w-40 rounded-full bg-surface px-3 py-1 text-footnote font-medium outline-none"
      />
    </label>
  )
}

function PageFooter({ pageId, owner, reviewBy, version, tight }: { pageId: string; owner?: string; reviewBy?: string; version: number; tight?: boolean }) {
  const [voted, setVoted] = useState<boolean | null>(null)
  const toast = useToast()
  const vote = (helpful: boolean) => {
    setVoted(helpful)
    api.feedback(pageId, helpful).then(() => toast({ text: 'Thanks. The owner sees this.', tone: 'ok' })).catch(() => {})
  }
  return (
    <footer data-export="skip" className={cx(tight ? 'mt-6' : 'mt-20', 'flex flex-wrap items-center justify-between gap-4 border-t border-stroke-light pt-6 text-footnote text-tertiary')}>
      <div className="flex items-center gap-3">
        <span>Was this helpful?</span>
        {(['yes', 'no'] as const).map((k) => {
          const helpful = k === 'yes'
          return (
            <button
              key={k}
              disabled={voted !== null}
              onClick={() => vote(helpful)}
              className={cx(
                'inline-flex h-8 w-8 items-center justify-center rounded-full border border-stroke-light transition hover:bg-surface-secondary disabled:opacity-100',
                voted === helpful && 'border-accent bg-accent-tint text-accent',
                voted !== null && voted !== helpful && 'opacity-40',
              )}
              aria-label={helpful ? 'Helpful' : 'Not helpful'}
            >
              <Icon name={helpful ? 'thumb-up' : 'thumb-down'} size={15} />
            </button>
          )
        })}
      </div>
      <div className="flex gap-4">
        {owner && <span>{owner}</span>}
        {reviewBy && <span>Review by {formatDate(reviewBy)}</span>}
        <span>Version {version}</span>
      </div>
    </footer>
  )
}
