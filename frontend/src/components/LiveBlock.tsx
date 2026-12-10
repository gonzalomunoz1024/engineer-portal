import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useBlockData } from '../hooks/useBlockData'
import { useNow } from '../hooks/useNow'
import { cx } from '../lib/cx'
import { timeAgo } from '../lib/data'
import { hasDataTokens } from '../lib/markdown'
import type { Block, BlockCheck } from '../types'
import { ViewRenderer } from '../views/renderers'
import { fill } from '../views/Terminal'
import { JsonTree } from './JsonTree'
import { Icon } from './ui/Icons'
import { Skeleton } from './ui/Skeleton'

interface Props {
  block: Block
  vars: Record<string, string>
  check?: BlockCheck
  /** when set, the details panel offers "Edit in Studio" */
  pageId?: string
  /** the Studio's preview: always run fresh, hide the reader chrome */
  bare?: boolean
  onVars?: (v: Record<string, string>) => void
}

/** One block as readers see it: the view, plus a quiet line that says it is live and where it came from. */
export function LiveBlock({ block, vars, check, pageId, bare, onVars }: Props) {
  // a reader runs the published block by id and stays current; the editor runs the draft request as written
  const data = useBlockData(block.type === 'apicall' ? { ...block, query: undefined } : block, vars,
    { fresh: bare, pageId: bare ? undefined : pageId, auto: !bare && !!pageId })
  const now = useNow()
  const [open, setOpen] = useState(false)
  // a "Try it" call has a request but only runs when the reader presses Send
  const live = !!block.query?.connectionId && block.type !== 'apicall'

  if (!live) {
    return (
      <section>
        {block.title && <BlockTitle title={fill(block.title, vars)} />}
        <ViewRenderer block={block} data={undefined} vars={vars} onVars={onVars} pageId={bare ? undefined : pageId} />
      </section>
    )
  }

  const quietProse = block.type === 'prose' && hasDataTokens(block.markdown)

  return (
    <section className="group/block">
      {block.title && <BlockTitle title={fill(block.title, vars)} />}

      {check?.status === 'BROKEN' && !bare && (
        <div className="mb-3 flex items-start gap-2 rounded-md bg-warning-tint px-3 py-2 text-footnote text-warning">
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>This view may be out of date. {check.message}.</span>
        </div>
      )}

      {data.status === 'loading' && data.output === undefined ? (
        <BlockSkeleton type={block.type} />
      ) : data.status === 'error' ? (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-secondary px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-footnote text-secondary">
            <Icon name="warning" size={16} className="text-warning" />
            <span>{data.error}</span>
          </div>
          <button className="text-footnote font-medium text-accent" onClick={data.refresh}>
            Try again
          </button>
        </div>
      ) : (
        <ViewRenderer block={block} data={data.output} vars={vars} />
      )}

      {!bare && (
        <div className={cx('mt-2.5 flex items-center gap-2 text-caption text-tertiary', quietProse && 'opacity-0 transition-opacity group-hover/block:opacity-100')}>
          <button
            className="inline-flex items-center gap-1.5 rounded-full py-0.5 hover:text-secondary"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
          >
            <span
              className={cx('h-1.5 w-1.5 rounded-full', (data.status === 'loading' || data.refreshing) && 'animate-pulse-subtle')}
              style={{ background: data.status === 'error' ? 'var(--color-critical)' : 'var(--color-healthy)' }}
            />
            Live
            {data.result && (
              <>
                <span>·</span>
                <span>{timeAgo(data.result.fetchedAt, now)}</span>
              </>
            )}
            {/* where it came from stays out of the way until someone looks for it */}
            <span className={cx('inline-flex items-center gap-1.5 transition-opacity', !open && 'opacity-0 group-hover/block:opacity-100 group-focus-within/block:opacity-100')}>
              {data.result && (
                <>
                  <span>·</span>
                  <span>{data.result.connectionName}</span>
                </>
              )}
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
            </span>
          </button>
          <button
            className="ml-auto hidden rounded-full p-1 hover:bg-surface-secondary hover:text-secondary group-hover/block:inline-flex"
            onClick={data.refresh}
            aria-label="Refresh"
            title="Refresh"
          >
            <Icon name="refresh" size={13} />
          </button>
        </div>
      )}

      {open && !bare && (
        <div className="animate-fade-in mt-2 space-y-3 rounded-lg border border-stroke-light p-4 text-footnote">
          <Row label="Request">
            <code className="font-mono text-[12px] break-all">
              {block.query!.method} {data.result?.url ?? block.query!.path}
            </code>
          </Row>
          {block.transform && (
            <Row label="Transform">
              <code className="font-mono text-[12px] break-all">{block.transform}</code>
            </Row>
          )}
          {data.raw !== undefined && (
            <Row label="Response">
              <JsonTree value={data.raw} collapsedDepth={1} className="max-h-64 overflow-auto" />
            </Row>
          )}
          {pageId && (
            <Link
              to={`/edit/${pageId}?block=${block.id}`}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              Edit this view <Icon name="arrow-right" size={13} />
            </Link>
          )}
        </div>
      )}
    </section>
  )
}

function BlockTitle({ title }: { title: string }) {
  return <h2 className="mb-3 text-title3 font-semibold">{title}</h2>
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3">
      <span className="text-tertiary">{label}</span>
      <div className="min-w-0 text-secondary">{children}</div>
    </div>
  )
}

function BlockSkeleton({ type }: { type: string }) {
  if (type === 'stat') return <Skeleton className="h-16 w-40" />
  if (type === 'prose') return <Skeleton className="h-6 w-full" />
  return (
    <div className="space-y-2">
      <Skeleton className="h-9" />
      <Skeleton className="h-9" />
      <Skeleton className="h-9 w-4/5" />
    </div>
  )
}
