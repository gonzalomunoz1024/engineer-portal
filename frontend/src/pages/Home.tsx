import { useEffect, useState } from 'react'
import { searchShortcut } from '../lib/platform'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { Modal } from '../components/ui/Overlay'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { timeAgo } from '../lib/data'
import { keepOnly, useShelf, type ShelfItem } from '../lib/shelf'
import type { LearningPath, PageSummary, Space, TagCount } from '../types'
import { PathCard } from './Paths'
import { TagCloud } from './TagPage'

/**
 * Engineering Portal's front door, organized by product. Search first (most people know what they
 * want), then every product's docs, then what changed lately. Any team adds its product in one step.
 */
export function Home({ onSearch }: { onSearch: () => void }) {
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [pages, setPages] = useState<PageSummary[]>([])
  const [error, setError] = useState<string>()
  const [adding, setAdding] = useState(false)

  const [paths, setPaths] = useState<LearningPath[]>([])
  const [tags, setTags] = useState<TagCount[]>([])
  const shelf = useShelf()

  useEffect(() => {
    api.spaces().then(setSpaces).catch((e: Error) => setError(e.message))
    api.allPages().then((all) => {
      setPages(all)
      // a page that was deleted leaves the reader's own shelf too
      keepOnly(new Set(all.map((p) => p.id)))
    }).catch(() => {})
    api.paths().then(setPaths).catch(() => {})
    api.tags().then(setTags).catch(() => {})
  }, [])

  const published = pages.filter((p) => p.published)
  const count = (spaceId: string) => published.filter((p) => p.spaceId === spaceId).length
  const bySpace = new Map(spaces?.map((s) => [s.id, s]))
  const recent = [...published]
    .filter((p) => p.updatedAt && bySpace.has(p.spaceId))
    .sort((x, y) => (y.updatedAt ?? '').localeCompare(x.updatedAt ?? ''))
    .slice(0, 6)
  const reveal = (i: number) => ({ animationDelay: `${i * 60}ms`, animationFillMode: 'backwards' as const })

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="ambient-blob ambient-blob-1" />
      <div aria-hidden className="ambient-blob ambient-blob-2" />
      <div aria-hidden className="ambient-blob ambient-blob-3" />

      <main className="relative mx-auto max-w-5xl px-5 pt-12 pb-24 sm:px-6 sm:pt-20">
        <div className="text-center">
          <h1 className="animate-fade-in text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] sm:text-[56px]">Engineering Portal</h1>
          <p className="animate-fade-in mx-auto mt-4 max-w-xl text-body text-secondary sm:text-title3" style={reveal(1)}>
            Every product's documentation in one place, built on live data.
          </p>
          <button
            onClick={onSearch}
            className="animate-fade-in mx-auto mt-9 flex w-full max-w-xl items-center gap-3 rounded-full border border-stroke-light bg-surface/90 px-5 py-3.5 text-left text-body text-tertiary shadow-card backdrop-blur transition hover:shadow-md"
            style={reveal(2)}
          >
            <Icon name="search" size={18} />
            <span className="flex-1">Search all docs</span>
            <kbd className="hidden rounded-md bg-surface-secondary px-2 py-0.5 font-sans text-caption text-tertiary sm:block">{searchShortcut()}</kbd>
          </button>
        </div>

        {error && <p className="mt-16 text-center text-footnote text-critical">{error}</p>}

        {(shelf.favourites.length > 0 || shelf.recents.length > 0) && (
          <section className="mt-12 grid gap-x-10 gap-y-8 sm:mt-16 sm:grid-cols-2" data-your-pages>
            {shelf.favourites.length > 0 && <Shelf title="Your favourites" icon="star-filled" items={shelf.favourites.slice(0, 5)} name="favourites" />}
            {shelf.recents.length > 0 && <Shelf title="Recently viewed" icon="clock" items={shelf.recents.slice(0, 5)} name="recent" />}
          </section>
        )}

        <section className="mt-12 sm:mt-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-title2 font-semibold tracking-tight">Products</h2>
            {/* quiet on purpose: this screen is for finding things; the card at the end of the grid says the same */}
            <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-footnote font-medium text-accent hover:bg-accent-tint">
              <Icon name="plus" size={14} /> Add a product
            </button>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {spaces === null && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
            {spaces?.map((s, i) => (
              <Link
                key={s.id}
                to={`/s/${s.slug}`}
                className="animate-fade-in group relative flex flex-col rounded-xl border border-stroke-light bg-surface/80 p-5 shadow-card backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
                style={reveal(i + 3)}
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg text-[22px]"
                  style={{ background: accentTint(s.accent), color: accentVar(s.accent) }}>
                  {s.icon || s.name.charAt(0)}
                </div>
                <div className="text-[17px] font-semibold tracking-tight">{s.name}</div>
                {s.tagline && <div className="mt-1 text-footnote text-secondary">{s.tagline}</div>}
                <div className="mt-auto pt-3 text-caption text-tertiary">
                  {[s.owner, count(s.id) === 0 ? 'No pages yet' : `${count(s.id)} ${count(s.id) === 1 ? 'page' : 'pages'}`].filter(Boolean).join(' · ')}
                </div>
                <Icon name="arrow-right" size={16}
                  className="absolute top-5 right-5 text-tertiary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </Link>
            ))}
            {spaces !== null && (
              <button onClick={() => setAdding(true)}
                className="flex min-h-32 flex-col items-start justify-center gap-3 rounded-xl border border-dashed border-stroke p-5 text-left text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-secondary"><Icon name="plus" size={18} /></span>
                <span>
                  <span className="block text-[17px] font-semibold">Add your product</span>
                  <span className="block text-footnote text-tertiary">Its own home for its docs, in a minute</span>
                </span>
              </button>
            )}
          </div>
        </section>

        {paths.length > 0 && (
          <section className="mt-16" data-home-paths>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-title2 font-semibold tracking-tight">New here? Follow a path</h2>
                <p className="mt-1 text-footnote text-secondary">Pages to read in order. Stop any time and pick up where you left off.</p>
              </div>
              <Link to="/paths" className="shrink-0 rounded-full px-2.5 py-1 text-footnote font-medium text-accent hover:bg-accent-tint">All paths</Link>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {paths.slice(0, 3).map((p) => <PathCard key={p.id} path={p} />)}
            </div>
          </section>
        )}

        {tags.length > 0 && (
          <section className="mt-16" data-home-tags>
            <h2 className="text-title2 font-semibold tracking-tight">Browse by tag</h2>
            <p className="mt-1 mb-5 text-footnote text-secondary">Pages about the same thing, whichever product they belong to.</p>
            <TagCloud tags={tags.slice(0, 14)} />
          </section>
        )}

        {recent.length > 0 && (
          <section className="mt-16">
            <h2 className="text-title2 font-semibold tracking-tight">Recently updated</h2>
            <div className="mt-5 divide-y divide-stroke-light overflow-hidden rounded-xl border border-stroke-light bg-surface/80 backdrop-blur">
              {recent.map((p) => {
                const s = bySpace.get(p.spaceId)!
                return (
                  <Link key={p.id} to={`/s/${s.slug}/${p.slug}`} className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-surface-secondary">
                    <span className="text-[18px]">{s.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium">{p.title}</span>
                      <span className="block truncate text-footnote text-tertiary">{s.name}</span>
                    </span>
                    <span className="shrink-0 text-footnote text-tertiary">{timeAgo(p.updatedAt)}</span>
                    <Icon name="arrow-right" size={15} className="text-tertiary transition group-hover:translate-x-0.5" />
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {adding && <AddProduct onClose={() => setAdding(false)} />}
      </main>
    </div>
  )
}

/** The reader's own pages: what they starred, and what they opened last. Kept in this browser. */
function Shelf({ title, icon, items, name }: { title: string; icon: 'star-filled' | 'clock'; items: ShelfItem[]; name: string }) {
  return (
    <div data-shelf={name}>
      <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
        <Icon name={icon} size={15} className={icon === 'star-filled' ? 'text-warning' : 'text-tertiary'} /> {title}
      </h2>
      <div className="mt-3 divide-y divide-stroke-light overflow-hidden rounded-xl border border-stroke-light bg-surface/80 backdrop-blur">
        {items.map((p) => (
          <Link key={p.id} to={`/s/${p.spaceSlug}/${p.slug}`} className="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-surface-secondary">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-subheadline font-medium">{p.title}</span>
              <span className="block truncate text-caption text-tertiary">{p.spaceName}</span>
            </span>
            <Icon name="arrow-right" size={14} className="shrink-0 text-tertiary transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </div>
  )
}

const ICONS = ['🛠️', '🚀', '🔑', '🗄️', '📦', '🛰️', '💳', '📱', '🧪', '🌐', '⚙️', '📊']
const ACCENTS = ['blue', 'green', 'orange', 'violet', 'pink', 'teal']

/** One short form: the product, what it does, who owns it. It lands in its new home, ready for a first page. */
function AddProduct({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [owner, setOwner] = useState('')
  const [icon, setIcon] = useState(ICONS[0])
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()

  const create = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const accent = ACCENTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % ACCENTS.length]
      const s = await api.createSpace({ name: name.trim(), tagline: tagline.trim() || undefined, icon, accent, order: 50, kind: 'product', owner: owner.trim() || undefined })
      onClose()
      navigate(`/s/${s.slug}`)
      toast({ text: `${s.name} is in the portal. Add its first page.`, tone: 'ok' })
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} width="max-w-md">
      <form onSubmit={(e) => { e.preventDefault(); void create() }} className="p-6">
        <h2 className="text-title3 font-semibold">Add your product</h2>
        <p className="mt-1 text-footnote text-secondary">Your product gets its own home for its docs. Anyone can read it; the team that owns it writes it.</p>
        <label className="mt-5 block text-caption font-medium text-secondary">Product name</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Payments" className="field mt-1.5 w-full" />
        <label className="mt-4 block text-caption font-medium text-secondary">What it does</label>
        <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Checkout, refunds and payouts" className="field mt-1.5 w-full" />
        <label className="mt-4 block text-caption font-medium text-secondary">Owned by</label>
        <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Payments platform team" className="field mt-1.5 w-full" />
        <div className="mt-4 text-caption font-medium text-secondary">Icon</div>
        <div className="mt-1.5 grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Icon">
          {ICONS.map((i) => (
            <button type="button" key={i} role="radio" aria-checked={icon === i} onClick={() => setIcon(i)}
              className={cx('flex h-10 items-center justify-center rounded-lg text-[20px] transition', icon === i ? 'bg-accent-tint ring-2 ring-accent' : 'hover:bg-surface-secondary')}>
              {i}
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button type="submit" disabled={!name.trim() || busy} className="btn btn-primary">{busy ? 'Adding…' : 'Add product'}</button>
        </div>
      </form>
    </Modal>
  )
}
