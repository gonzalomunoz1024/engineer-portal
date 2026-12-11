import { useEffect, useRef, useState } from 'react'
import { useConfirm } from '../components/Confirm'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { VersionSheet } from '../editor/History'
import { api } from '../lib/api'
import { formatDate, timeAgo } from '../lib/data'
import { cx } from '../lib/cx'
import type { OldLink, Page, PageContent, PageFreshness, PageVersion, PageVersionFull, Space, TagCount, Variable } from '../types'
import { Label } from './RequestPane'

export interface PageMeta {
  section?: string
  owner?: string
  reviewBy?: string
  slug?: string
  order?: number
  /** left out, the page keeps the tags it has */
  tags?: string[]
}

const MAX_TAGS = 10
/** A tag as the portal stores it: lower case, no leading #, one line. */
export const cleanTag = (raw: string) => raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase().slice(0, 32)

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
  onMoved,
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
  /** the page after it moved to another product */
  onMoved?: (p: Page) => void
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const [history, setHistory] = useState<PageVersion[]>([])
  const [opened, setOpened] = useState<PageVersion | null>(null)
  const [spaces, setSpaces] = useState<Space[]>([])
  const [known, setKnown] = useState<TagCount[]>([])
  const [old, setOld] = useState<OldLink[]>([])
  useEffect(() => {
    versions().then(setHistory).catch(() => {})
    api.spaces().then(setSpaces).catch(() => {})
    api.tags().then(setKnown).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // the addresses that still open the page: they change when it is renamed or moved
  useEffect(() => {
    if (saved?.id) api.addresses(saved.id).then(setOld).catch(() => {})
  }, [saved?.id, saved?.slug, saved?.spaceId])

  const space = spaces.find((s) => s.id === saved?.spaceId)

  const move = async (to: Space) => {
    if (!saved) return
    const ok = await confirm({
      title: `Move this page to ${to.name}?`,
      message: saved.published ? 'Readers find it there from now on. Its old address keeps opening it.' : 'It leaves this product and shows up there once you publish it.',
      action: 'Move',
      safe: true,
    })
    if (!ok) return
    try {
      const moved = await api.movePage(saved.id, to.id)
      onMoved?.(moved)
      // the section and the address are the moved page's now, so nothing typed here overrides them
      onMeta({ ...meta, section: moved.section, slug: undefined })
      toast({ text: saved.published ? `Moved to ${to.name}. Its old address still opens it.` : `Moved to ${to.name}.`, tone: 'ok' })
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    }
  }

  const restore = (v: PageVersionFull) => {
    const before = content
    onContent(v.content)
    setOpened(null)
    toast({
      text: `Version ${v.version} is back in your draft. Publish to make it live.`,
      tone: 'ok',
      action: { label: 'Undo', onClick: () => onContent(before) },
    })
  }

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
          {saved && space && spaces.length > 1 && (
            <div>
              <Label>Product</Label>
              <select className="field" data-move-page value={space.id} onChange={(e) => { const to = spaces.find((s) => s.id === e.target.value); if (to) void move(to) }}>
                {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <Label>Section in the product</Label>
            <input className="field" value={meta.section ?? ''} placeholder="e.g. Exemptions" onChange={(e) => onMeta({ ...meta, section: e.target.value || undefined })} />
          </div>
          <div className="col-span-2">
            <Label>Address</Label>
            <input className="field field-mono" value={meta.slug ?? saved?.slug ?? ''} onChange={(e) => onMeta({ ...meta, slug: e.target.value })} />
            {meta.slug === undefined && saved && !saved.published && <Hint>Follows the title until you publish.</Hint>}
            {old.length > 0 && (
              <p className="mt-1 text-caption text-tertiary" data-old-addresses>
                Old links keep working. Also opens at{' '}
                {old.slice(0, 3).map((o, i) => (
                  <span key={`${o.spaceSlug}/${o.slug}`}>{i > 0 && ', '}<span className="font-mono text-secondary">/s/{o.spaceSlug}/{o.slug}</span></span>
                ))}
                {old.length > 3 && ` and ${old.length - 3} more`}.
              </p>
            )}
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
        <TagsField tags={meta.tags ?? saved?.tags ?? []} known={known} onChange={(tags) => onMeta({ ...meta, tags })} />
      </section>

      {saved && <PreviewLink pageId={saved.id} published={!!saved.published} />}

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
                <span className={cx('absolute top-2.5 -left-[21px] h-2 w-2 rounded-full', i === 0 ? 'bg-accent' : 'bg-stroke')} />
                <button data-version={h.version} onClick={() => setOpened(h)}
                  className="group -mx-2 flex w-[calc(100%+1rem)] items-baseline gap-1 rounded-lg px-2 py-1 text-left transition hover:bg-surface-secondary">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">Version {h.version}</span>
                    {i === 0 && <span className="text-tertiary"> · what readers see</span>}
                    <span className="text-secondary"> · {h.note}</span>
                    <span className="text-tertiary" title={formatDate(h.publishedAt, true)}> · {timeAgo(h.publishedAt)}</span>
                  </span>
                  <span className="shrink-0 text-caption font-medium text-accent opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">See changes</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {history.length > 0 && <Hint>Open a version to see what it changed, or to bring it back into your draft.</Hint>}
      </section>

      {opened && saved && <VersionSheet pageId={saved.id} version={opened} draft={content} onRestore={restore} onClose={() => setOpened(null)} />}
    </div>
  )
}

/** Tags cut across products: one tag can gather pages from all of them. */
function TagsField({ tags, known, onChange }: { tags: string[]; known: TagCount[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const full = tags.length >= MAX_TAGS
  const add = (raw: string) => {
    const tag = cleanTag(raw)
    setText('')
    if (!tag || tags.includes(tag) || full) return
    onChange([...tags, tag])
  }
  const typed = cleanTag(text)
  const suggestions = known.map((k) => k.tag).filter((t) => !tags.includes(t) && (!typed || t.includes(typed))).slice(0, 6)
  return (
    <div data-tags-field>
      <Label>Tags</Label>
      <div className="field flex min-h-[38px] cursor-text flex-wrap items-center gap-1.5 !py-1.5" onClick={() => input.current?.focus()}>
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface-secondary py-0.5 pr-1 pl-2.5 text-caption font-medium text-secondary">
            {t}
            <button onClick={(e) => { e.stopPropagation(); onChange(tags.filter((x) => x !== t)) }} aria-label={`Remove the tag ${t}`} className="rounded-full p-0.5 text-tertiary hover:bg-stroke-light hover:text-primary">
              <Icon name="close" size={11} />
            </button>
          </span>
        ))}
        {!full && (
          <input
            ref={input}
            value={text}
            aria-label="Add a tag"
            placeholder={tags.length === 0 ? 'e.g. how-to, security' : ''}
            className="min-w-[8ch] flex-1 bg-transparent text-footnote outline-none placeholder:text-tertiary"
            onChange={(e) => (/[,\n]/.test(e.target.value) ? add(e.target.value.replace(/[,\n]/g, '')) : setText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); add(text) }
              else if (e.key === 'Backspace' && !text && tags.length > 0) onChange(tags.slice(0, -1))
            }}
            onBlur={() => text.trim() && add(text)}
          />
        )}
      </div>
      {full ? (
        <Hint>Ten tags is the most a page can carry.</Hint>
      ) : suggestions.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-caption text-tertiary">
          Used on other pages:
          {suggestions.map((t) => (
            <button key={t} data-suggest-tag={t} onMouseDown={(e) => e.preventDefault()} onClick={() => add(t)}
              className="rounded-full border border-stroke-light px-2 py-0.5 font-medium text-secondary transition hover:border-accent hover:text-accent">
              {t}
            </button>
          ))}
        </div>
      ) : (
        <Hint>A tag gathers pages from every product. Press Enter after each one.</Hint>
      )}
    </div>
  )
}

/** A link that shows the draft to whoever holds it, for a review before publishing. */
function PreviewLink({ pageId, published }: { pageId: string; published: boolean }) {
  const toast = useToast()
  const [token, setToken] = useState<string | null>()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.previewLink(pageId).then((p) => setToken(p?.token ?? null)).catch(() => setToken(null))
  }, [pageId])
  const url = token ? `${window.location.origin}/preview/${token}` : ''
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const copy = () => navigator.clipboard.writeText(url).then(() => toast({ text: 'Preview link copied.', tone: 'ok' }), () => toast({ text: 'Select the link and copy it.', tone: 'error' }))
  return (
    <section data-preview-link>
      <div className="text-footnote font-semibold">Preview link</div>
      <div className="mb-2 text-caption text-tertiary">
        {published ? 'Shows your draft, changes and all, before you publish them.' : 'Shows your draft before the page is published.'} Anyone with the link can read it; it is listed nowhere.
      </div>
      {token === undefined ? null : token ? (
        <div className="flex items-center gap-2">
          <input readOnly className="field field-mono min-w-0 flex-1" value={url} onFocus={(e) => e.target.select()} aria-label="Preview link" />
          <button className="btn shrink-0" onClick={copy}><Icon name="copy" size={14} /> Copy</button>
          <button className="btn shrink-0" disabled={busy} data-stop-preview
            onClick={() => run(async () => { await api.stopPreview(pageId); setToken(null); toast({ text: 'The preview link is off. It no longer opens the draft.', tone: 'ok' }) })}>
            Turn off
          </button>
        </div>
      ) : (
        <button className="btn" disabled={busy} data-create-preview onClick={() => run(async () => setToken((await api.sharePreview(pageId)).token))}>
          <Icon name="share" size={14} /> Create a preview link
        </button>
      )}
    </section>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-caption text-tertiary">{children}</p>
}
