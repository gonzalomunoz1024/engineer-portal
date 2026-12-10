import { useEffect, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { formatDate, timeAgo } from '../lib/data'
import { cx } from '../lib/cx'
import type { Page, PageContent, PageFreshness, PageVersion, Variable } from '../types'
import { Label } from './RequestPane'

export interface PageMeta {
  section?: string
  owner?: string
  reviewBy?: string
  slug?: string
  order?: number
}

/** Everything about the page that is not a block: summary, ownership, review date, variables. */
export function PageSettings({
  content,
  meta,
  saved,
  hint,
  onContent,
  onMeta,
  versions,
  freshness,
  onSelectBlock,
}: {
  content: PageContent
  /** only what the author changed here; everything else shows what is saved */
  meta: PageMeta
  /** the page as the server has it */
  saved?: Page | null
  /** one line under the heading, for the screen this sits in */
  hint?: string
  onContent: (c: PageContent) => void
  onMeta: (m: PageMeta) => void
  versions: () => Promise<PageVersion[]>
  freshness: PageFreshness | null
  onSelectBlock: (id: string) => void
}) {
  const [history, setHistory] = useState<PageVersion[]>([])
  useEffect(() => {
    versions().then(setHistory).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setVar = (i: number, v: Partial<Variable>) =>
    onContent({ ...content, variables: content.variables.map((x, j) => (j === i ? { ...x, ...v } : x)) })

  const problems = freshness?.blocks.filter((b) => b.status !== 'OK') ?? []

  return (
    <div className="mx-auto max-w-2xl space-y-8 pb-16">
      <div>
        <h2 className="text-title2 font-semibold">Page settings</h2>
        {hint && <p className="mt-1 text-footnote text-secondary">{hint}</p>}
      </div>

      {problems.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning-tint p-4">
          <div className="mb-2 flex items-center gap-2 text-footnote font-semibold text-warning">
            <Icon name="warning" size={16} /> The freshness guardian found {problems.length === 1 ? 'an issue' : `${problems.length} issues`}
          </div>
          <ul className="space-y-1.5">
            {problems.map((p) => (
              <li key={p.blockId} className="text-footnote">
                <button onClick={() => onSelectBlock(p.blockId)} className="font-medium hover:underline">{p.blockTitle ?? 'A view'}</button>
                <span className="text-secondary">: {p.message}</span>
                {p.missing.length > 0 && <div className="font-mono text-caption2 text-tertiary">no longer returned: {p.missing.slice(0, 4).join(', ')}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="space-y-4">
        <div>
          <Label>Summary (one sentence readers see under the title)</Label>
          <textarea rows={2} className="field" value={content.summary ?? ''} onChange={(e) => onContent({ ...content, summary: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Section in the product</Label>
            <input className="field" value={meta.section ?? ''} placeholder="e.g. Exemptions" onChange={(e) => onMeta({ ...meta, section: e.target.value || undefined })} />
          </div>
          <div>
            <Label>Address</Label>
            <input className="field field-mono" value={meta.slug ?? saved?.slug ?? ''} onChange={(e) => onMeta({ ...meta, slug: e.target.value })} />
            {meta.slug === undefined && saved && !saved.published && <Hint>Follows the title until you publish.</Hint>}
          </div>
          <div>
            <Label>Owner (team or person)</Label>
            <input className="field" value={meta.owner ?? ''} placeholder="The team that keeps this page true" onChange={(e) => onMeta({ ...meta, owner: e.target.value || undefined })} />
          </div>
          <div>
            <Label>Review by</Label>
            <input type="date" className="field" value={meta.reviewBy ?? saved?.reviewBy ?? ''} onChange={(e) => onMeta({ ...meta, reviewBy: e.target.value || undefined })} />
            {!meta.reviewBy && !saved?.reviewBy && <Hint>Set to six months from the day you publish.</Hint>}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <div>
            <div className="text-footnote font-semibold">Variables</div>
            <div className="text-caption text-tertiary">Inputs readers can change. Use them in requests as {'{{name}}'}; they live in the page URL.</div>
          </div>
          <button className="text-caption font-medium text-accent" onClick={() => onContent({ ...content, variables: [...content.variables, { name: `var${content.variables.length + 1}`, label: '', defaultValue: '' }] })}>
            Add
          </button>
        </div>
        <div className="space-y-1.5">
          {content.variables.map((v, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5">
              <input className="field field-mono" value={v.name} placeholder="name" onChange={(e) => setVar(i, { name: e.target.value.replace(/[^A-Za-z0-9_]/g, '') })} />
              <input className="field" value={v.label ?? ''} placeholder="Label" onChange={(e) => setVar(i, { label: e.target.value })} />
              <input className="field" value={v.defaultValue ?? ''} placeholder="Default" onChange={(e) => setVar(i, { defaultValue: e.target.value })} />
              <button className="px-1 text-tertiary hover:text-critical" aria-label="Remove variable" onClick={() => onContent({ ...content, variables: content.variables.filter((_, j) => j !== i) })}>
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
          {content.variables.length === 0 && <div className="text-caption text-tertiary">None yet.</div>}
        </div>
      </section>

      <section>
        <div className="mb-2 text-footnote font-semibold">History</div>
        {history.length === 0 ? (
          <div className="text-caption text-tertiary">Not published yet.</div>
        ) : (
          <ol className="space-y-2 border-l border-stroke pl-4">
            {history.map((h, i) => (
              <li key={h.id} className="relative text-footnote">
                <span className={cx('absolute top-1.5 -left-[21px] h-2 w-2 rounded-full', i === 0 ? 'bg-accent' : 'bg-stroke')} />
                <span className="font-medium">Version {h.version}</span>
                <span className="text-secondary"> · {h.note}</span>
                <span className="text-tertiary" title={formatDate(h.publishedAt, true)}> · {timeAgo(h.publishedAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-caption text-tertiary">{children}</p>
}
