import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FreshnessRing } from '../components/FreshnessRing'
import { LiveBlock } from '../components/LiveBlock'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { download, pageToHtml, settled } from '../lib/exportHtml'
import { cx } from '../lib/cx'
import { formatDate, timeAgo } from '../lib/data'
import type { PageFreshness, ReaderPage, Variable } from '../types'
import { NotFound } from './NotFound'

/** A published page, read live. Variables live in the URL, so any link is a shareable answer. */
export function Reader({ spaceSlug, pageSlug }: { spaceSlug: string; pageSlug: string }) {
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
    api.read(spaceSlug, pageSlug).then((p) => {
      setPage(p)
      document.title = `${p.content.title} · Engineering Portal`
      api.pageFreshness(p.page.id).then(setFresh).catch(() => {})
    }).catch(() => setMissing(true))
  }, [spaceSlug, pageSlug])

  const vars = useMemo(() => {
    const out: Record<string, string> = {}
    for (const v of page?.content.variables ?? []) out[v.name] = params.get(v.name) ?? v.defaultValue ?? ''
    return out
  }, [page, params])

  if (missing) return <NotFound />
  if (!page)
    return (
      <div className="mx-auto max-w-[720px] space-y-4">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-10 h-40" />
      </div>
    )

  const { content, page: meta } = page
  const checkFor = (blockId: string) => fresh?.blocks.find((b) => b.blockId === blockId)

  const setVar = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    const def = content.variables.find((v) => v.name === name)?.defaultValue ?? ''
    if (value === def) next.delete(name)
    else next.set(name, value)
    setParams(next, { replace: true })
  }

  return (
    <article ref={articleRef} className="animate-fade-in mx-auto max-w-[760px]">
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
          {meta.updatedAt && <span>Updated {timeAgo(meta.updatedAt)}</span>}
          <button data-export="skip" onClick={exportHtml} disabled={exporting} title="Download this page as one HTML file, live data included"
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-secondary hover:bg-surface-secondary hover:text-primary">
            <Icon name="arrow-right" size={13} className="rotate-90" /> {exporting ? 'Preparing…' : 'Download HTML'}
          </button>
          <Link data-export="skip" to={`/edit/${meta.id}`} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-secondary hover:bg-surface-secondary hover:text-primary">
            <Icon name="pencil" size={13} /> Edit
          </Link>
        </div>
      </header>

      {content.variables.length > 0 && <VariableBar variables={content.variables} values={vars} onChange={setVar} />}

      <div className="mt-10 space-y-12">
        {content.blocks.map((b) => (
          <LiveBlock key={b.id} block={b} vars={vars} check={checkFor(b.id)} pageId={meta.id} />
        ))}
      </div>

      <PageFooter pageId={meta.id} owner={meta.owner} reviewBy={meta.reviewBy} version={meta.version} />
    </article>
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

function PageFooter({ pageId, owner, reviewBy, version }: { pageId: string; owner?: string; reviewBy?: string; version: number }) {
  const [voted, setVoted] = useState<boolean | null>(null)
  const toast = useToast()
  const vote = (helpful: boolean) => {
    setVoted(helpful)
    api.feedback(pageId, helpful).then(() => toast({ text: 'Thanks. The owner sees this.', tone: 'ok' })).catch(() => {})
  }
  return (
    <footer data-export="skip" className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-stroke-light pt-6 text-footnote text-tertiary">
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
