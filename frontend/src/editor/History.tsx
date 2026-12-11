import { useEffect, useMemo, useState } from 'react'
import { LiveBlock } from '../components/LiveBlock'
import { Icon } from '../components/ui/Icons'
import { Modal, useOverlayClose } from '../components/ui/Overlay'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { formatDate, timeAgo } from '../lib/data'
import { blockLabel, blockWords, diffPages, summarize, unchanged, type BlockChange, type PageDiff, type Part } from '../lib/pageDiff'
import type { PageContent, PageVersion, PageVersionFull } from '../types'

type Mode = 'changes' | 'restore' | 'page'

/**
 * One version of a page, opened from its history: what it changed, what putting it back would
 * change, and the page as readers saw it. Restoring puts it in the draft; nothing is published.
 */
export function VersionSheet({ pageId, version, draft, onRestore, onClose }: {
  pageId: string
  version: PageVersion
  /** the page as the author has it now */
  draft: PageContent
  onRestore: (v: PageVersionFull) => void
  onClose: () => void
}) {
  const [full, setFull] = useState<PageVersionFull | null>(null)
  const [before, setBefore] = useState<PageVersionFull | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [mode, setMode] = useState<Mode>('changes')

  useEffect(() => {
    api.version(pageId, version.version).then(setFull).catch((e: Error) => setError(e.message))
    if (version.version > 1) api.version(pageId, version.version - 1).then(setBefore).catch(() => setBefore(null))
    else setBefore(null)
  }, [pageId, version.version])

  const changes = useMemo(() => (full && before !== undefined ? diffPages(before?.content, full.content) : null), [full, before])
  const restore = useMemo(() => (full ? diffPages(draft, full.content) : null), [full, draft])
  const sameAsDraft = restore ? unchanged(restore) : false

  return (
    <Modal onClose={onClose} width="max-w-3xl" raised panelClassName="h-[85vh]">
      <div data-version-sheet className="flex min-h-0 flex-1 flex-col">
        <header className="border-b border-stroke-light px-6 pt-5 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-title3 font-semibold">Version {version.version}</h2>
              <p className="mt-0.5 truncate text-footnote text-secondary">
                {version.note} · <span title={formatDate(version.publishedAt, true)}>published {timeAgo(version.publishedAt)}</span>
              </p>
            </div>
            <CloseButton />
          </div>
          <div className="mt-4 inline-flex rounded-lg bg-surface-secondary p-0.5 text-footnote" role="tablist">
            {([['changes', 'What it changed'], ['restore', 'Compared with your draft'], ['page', 'The page then']] as [Mode, string][]).map(([m, label]) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={cx('rounded-md px-3 py-1 font-medium transition', mode === m ? 'bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary')}>
                {label}
              </button>
            ))}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {error && <p role="alert" className="text-footnote text-critical">{error}</p>}
          {!full && !error && <div className="space-y-3"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}
          {full && mode === 'changes' && changes && (
            before ? <DiffView diff={changes} lead={`Compared with version ${version.version - 1}`} />
              : <DiffView diff={changes} lead="The first version: everything in it was new" />
          )}
          {full && mode === 'restore' && restore && (
            <DiffView diff={restore} lead={sameAsDraft ? 'Your draft already reads like this version' : 'What your draft would become if you restore this version'} />
          )}
          {full && mode === 'page' && <PageThen content={full.content} />}
        </div>

        <footer className="flex items-center justify-between gap-4 border-t border-stroke-light px-6 py-3.5">
          <span className="text-caption text-tertiary">Restoring changes your draft only. Readers see it once you publish.</span>
          <button className="btn btn-primary shrink-0" disabled={!full || sameAsDraft} onClick={() => full && onRestore(full)} data-restore>
            <Icon name="history" size={14} /> Restore this version
          </button>
        </footer>
      </div>
    </Modal>
  )
}

function CloseButton() {
  const close = useOverlayClose()
  return (
    <button onClick={close} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary hover:text-primary" aria-label="Close">
      <Icon name="close" size={16} />
    </button>
  )
}

/** The page as it was, drawn with the same views readers get. Live views show today's data. */
function PageThen({ content }: { content: PageContent }) {
  const vars = Object.fromEntries(content.variables.map((v) => [v.name, v.defaultValue ?? '']))
  return (
    <div>
      <h3 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{content.title}</h3>
      {content.summary && <p className="mt-2 text-subheadline text-secondary">{content.summary}</p>}
      <div className="pointer-events-none mt-6 space-y-8">
        {content.blocks.map((b) => (b.type === 'shared' ? <Quiet key={b.id}>A block shared across pages</Quiet> : <LiveBlock key={b.id} block={b} vars={vars} bare />))}
      </div>
    </div>
  )
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg bg-surface-secondary px-4 py-3 text-footnote text-tertiary">{children}</div>
}

/** A comparison, block by block. Blocks that did not change fold into one quiet line. */
export function DiffView({ diff, lead }: { diff: PageDiff; lead: string }) {
  // runs of unchanged blocks become one line, so the eye lands on what changed
  const rows: (BlockChange | { kind: 'fold'; count: number })[] = []
  for (const c of diff.blocks) {
    const last = rows[rows.length - 1]
    if (c.kind === 'same') {
      if (last?.kind === 'fold') last.count++
      else rows.push({ kind: 'fold', count: 1 })
    } else rows.push(c)
  }
  return (
    <div data-diff>
      <div className="text-caption text-tertiary">{lead}</div>
      <div className="mt-0.5 text-[17px] font-semibold tracking-tight" data-diff-summary>{summarize(diff)}</div>

      <div className="mt-5 space-y-3">
        {diff.title && <Change label="Title"><Words parts={[{ text: diff.title[0], kind: 'removed' }, { text: ' ', kind: 'same' }, { text: diff.title[1], kind: 'added' }]} /></Change>}
        {diff.summary && <Change label="Summary"><Words parts={[{ text: diff.summary[0], kind: 'removed' }, { text: ' ', kind: 'same' }, { text: diff.summary[1], kind: 'added' }]} /></Change>}
        {diff.inputs && <Change label="Reader inputs"><span className="text-secondary">The inputs readers can change were edited.</span></Change>}
        {rows.map((r, i) =>
          r.kind === 'fold' ? (
            <div key={i} className="flex items-center gap-3 text-caption text-tertiary">
              <span className="h-px flex-1 bg-stroke-light" />
              {r.count} {r.count === 1 ? 'block' : 'blocks'} unchanged
              <span className="h-px flex-1 bg-stroke-light" />
            </div>
          ) : (
            <Change key={i} label={blockLabel(r.block)} kind={r.kind}>
              {r.kind === 'changed' && r.parts && <Words parts={r.parts} />}
              {r.kind === 'changed' && r.formatOnly && <span className="text-secondary">{blockWords(r.block) || blockLabel(r.block)}<br /><span className="text-tertiary">Its words are the same. How they are set (bold, a heading, a link) changed.</span></span>}
              {r.kind === 'changed' && r.settingsOnly && <span className="text-secondary">{blockWords(r.block) || blockLabel(r.block)}<br /><span className="text-tertiary">Its words are the same. Where its data comes from, or how it is shown, changed.</span></span>}
              {r.kind === 'added' && <Words parts={[{ text: blockWords(r.block) || blockLabel(r.block), kind: 'added' }]} />}
              {r.kind === 'removed' && <Words parts={[{ text: blockWords(r.block) || blockLabel(r.block), kind: 'removed' }]} />}
            </Change>
          ),
        )}
      </div>
    </div>
  )
}

function Change({ label, kind = 'changed', children }: { label: string; kind?: 'added' | 'removed' | 'changed' | 'same'; children: React.ReactNode }) {
  const tone = kind === 'added' ? 'border-l-healthy' : kind === 'removed' ? 'border-l-critical' : 'border-l-accent'
  return (
    <div data-change={kind} className={cx('rounded-lg border border-l-[3px] border-stroke-light bg-surface px-4 py-3', tone)}>
      <div className="mb-1 flex items-center gap-2 text-caption">
        <span className="font-semibold text-secondary">{label}</span>
        <span className={cx('font-medium', kind === 'added' ? 'text-healthy' : kind === 'removed' ? 'text-critical' : 'text-accent')}>
          {kind === 'added' ? 'Added' : kind === 'removed' ? 'Removed' : 'Changed'}
        </span>
      </div>
      <div className="text-subheadline leading-relaxed break-words whitespace-pre-wrap">{children}</div>
    </div>
  )
}

function Words({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'same' ? <span key={i}>{p.text}</span>
          : p.kind === 'added' ? <ins key={i} className="diff-added">{p.text}</ins>
            : <del key={i} className="diff-removed">{p.text}</del>,
      )}
    </>
  )
}
