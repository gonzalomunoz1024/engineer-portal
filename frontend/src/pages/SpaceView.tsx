import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import type { NewPageStart } from '../WorkspaceApp'
import type { PageSummary, Space } from '../types'
import { NotFound } from './NotFound'
import { Reader } from './Reader'

/** A space: a slim rail of its pages on the left, the page (or the landing page) on the right. */
export function SpaceView({ onNewPage }: { onNewPage: (spaceId?: string, begin?: NewPageStart) => void }) {
  const { space: spaceSlug = '', page: pageSlug } = useParams()
  const [space, setSpace] = useState<Space | null>(null)
  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [missing, setMissing] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    setSpace(null)
    setPages(null)
    setMissing(false)
    api.space(spaceSlug).then((s) => {
      // the product took a new address: old links to it, and to its pages, land on the new one
      if (s.slug !== spaceSlug) {
        navigate(`/s/${s.slug}${pageSlug ? `/${pageSlug}` : ''}${window.location.search}${window.location.hash}`, { replace: true })
        return
      }
      setSpace(s)
    }).catch(() => setMissing(true))
    api.pages(spaceSlug).then(setPages).catch(() => setPages([]))
  }, [spaceSlug])

  const published = useMemo(() => (pages ?? []).filter((p) => p.published), [pages])
  const landing = published.find((p) => p.id === space?.landingPageId)
  const shownSlug = pageSlug ?? landing?.slug

  const sections = useMemo(() => {
    const groups = new Map<string, PageSummary[]>()
    for (const p of published) {
      if (p.id === space?.landingPageId) continue
      const key = p.section ?? ''
      groups.set(key, [...(groups.get(key) ?? []), p])
    }
    const first = (ps: PageSummary[]) => Math.min(...ps.map((p) => p.order))
    return [...groups.entries()].sort((a, b) => first(a[1]) - first(b[1]))
  }, [published, space])

  if (missing) return <NotFound message="This product does not exist." />

  const newPage = () => onNewPage(space?.id)


  return (
    <div className="mx-auto flex max-w-[1280px] gap-10 px-5">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 flex-col overflow-y-auto py-8 md:flex">
        {space ? (
          <Link to={`/s/${space.slug}`} className="mb-6 flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md text-[16px]"
              style={{ background: accentTint(space.accent), color: accentVar(space.accent) }}
            >
              {space.icon || space.name.charAt(0)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold leading-tight tracking-tight">{space.name}</span>
              {space.owner && <span className="block truncate text-caption text-tertiary">{space.owner}</span>}
            </span>
          </Link>
        ) : (
          <Skeleton className="mb-6 h-8 w-40" />
        )}

        <nav className="flex-1 space-y-5">
          {landing && <RailLink to={`/s/${spaceSlug}/${landing.slug}`} active={shownSlug === landing.slug} label="Overview" />}
          {sections.map(([section, items]) => (
            <div key={section}>
              {section && <div className="mb-1.5 px-2.5 text-caption font-medium text-tertiary">{section}</div>}
              <div className="space-y-0.5">
                {items.map((p) => (
                  <RailLink key={p.id} to={`/s/${spaceSlug}/${p.slug}`} active={shownSlug === p.slug} label={p.title} />
                ))}
              </div>
            </div>
          ))}
          {pages === null && <Skeleton className="h-24" />}
        </nav>

        <div className="mt-6 space-y-1 border-t border-stroke-light pt-4">
          <button onClick={newPage} className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-footnote text-secondary hover:bg-surface-secondary hover:text-primary">
            <Icon name="plus" size={15} /> New page
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 py-6 md:py-10">
        {space && pages && (
          <MobileNav space={space} landing={landing} sections={sections} shownSlug={shownSlug} onNew={newPage} />
        )}
        {space && shownSlug ? (
          <Reader key={`${spaceSlug}/${shownSlug}`} spaceSlug={spaceSlug} pageSlug={shownSlug} />
        ) : space && pages ? (
          <SpaceIndex space={space} pages={published} onNew={(begin) => onNewPage(space.id, begin)} />
        ) : (
          <div className="mx-auto max-w-[720px] space-y-4">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="mt-10 h-40" />
          </div>
        )}
      </main>
    </div>
  )
}

/** Small screens have no rail: the product and its pages fold into one line above the page. */
function MobileNav({ space, landing, sections, shownSlug, onNew }: {
  space: Space
  landing?: PageSummary
  sections: [string, PageSummary[]][]
  shownSlug?: string
  onNew: () => void
}) {
  const [open, setOpen] = useState(false)
  const count = sections.reduce((n, [, ps]) => n + ps.length, 0) + (landing ? 1 : 0)
  useEffect(() => setOpen(false), [shownSlug])
  if (count === 0) return null
  return (
    <div className="mb-6 md:hidden">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2.5 rounded-xl bg-surface-secondary px-3.5 py-2.5 text-left">
        <span className="text-[16px]">{space.icon || space.name.charAt(0)}</span>
        <span className="min-w-0 flex-1 truncate text-footnote font-medium">{space.name}</span>
        <span className="text-caption text-tertiary">{count} {count === 1 ? 'page' : 'pages'}</span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} className="text-tertiary" />
      </button>
      {open && (
        <nav className="animate-fade-in mt-2 space-y-4 rounded-xl border border-stroke-light p-2">
          {landing && <RailLink to={`/s/${space.slug}/${landing.slug}`} active={shownSlug === landing.slug} label="Overview" />}
          {sections.map(([section, items]) => (
            <div key={section}>
              {section && <div className="mb-1 px-2.5 text-caption font-medium text-tertiary">{section}</div>}
              {items.map((p) => (
                <RailLink key={p.id} to={`/s/${space.slug}/${p.slug}`} active={shownSlug === p.slug} label={p.title} />
              ))}
            </div>
          ))}
          <button onClick={onNew} className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-footnote text-secondary">
            <Icon name="plus" size={15} /> New page
          </button>
        </nav>
      )}
    </div>
  )
}

function RailLink({ to, label, active }: { to: string; label: string; active: boolean }) {
  return (
    <NavLink
      to={to}
      className={cx(
        'block truncate rounded-md px-2.5 py-1.5 text-[14px] transition-colors',
        active ? 'bg-accent-tint font-medium text-accent' : 'text-secondary hover:bg-surface-secondary hover:text-primary',
      )}
    >
      {label}
    </NavLink>
  )
}

function StartCard({ icon, title, hint, onClick }: { icon: 'layers' | 'wand' | 'sparkle' | 'doc'; title: string; hint: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="group flex flex-col items-start gap-3 rounded-xl border border-stroke-light p-5 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-tint text-accent transition group-hover:bg-accent group-hover:text-white"><Icon name={icon} size={18} /></span>
      <span>
        <span className="block text-body font-semibold">{title}</span>
        <span className="mt-0.5 block text-footnote text-secondary">{hint}</span>
      </span>
    </button>
  )
}

function SpaceIndex({
  space,
  pages,
  onNew,
}: {
  space: Space
  pages: PageSummary[]
  onNew: (begin: NewPageStart) => void
}) {
  return (
    <div className="animate-fade-in mx-auto max-w-[720px]">
      <h1 className="text-[40px] leading-tight font-semibold tracking-[-0.03em]">{space.name}</h1>
      {space.tagline && <p className="mt-2 text-title3 text-secondary">{space.tagline}</p>}
      {space.owner && <p className="mt-2 text-footnote text-tertiary">Owned by {space.owner}</p>}
      {pages.length === 0 ? (
        <div className="mt-12">
          <h2 className="text-title3 font-semibold">Add your first page</h2>
          <p className="mt-1 text-footnote text-secondary">Pick how you want to start. Every way opens in the same editor, so you can mix them later.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <StartCard icon="layers" title="Blank or copied" hint="Start blank, or copy a page that already works." onClick={() => onNew('templates')} />
            <StartCard icon="wand" title="Describe it" hint="Devin builds the page from your APIs." onClick={() => onNew('devin')} />
            <StartCard icon="sparkle" title="Use your own AI agent" hint="Copilot or any agent, with the portal skill." onClick={() => onNew('own')} />
            <StartCard icon="doc" title="Bring a document" hint="Markdown, HTML or a Confluence page becomes a draft." onClick={() => onNew('import')} />
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-3">
          {pages.map((p) => (
            <Link
              key={p.id}
              to={`/s/${space.slug}/${p.slug}`}
              className="group rounded-lg border border-stroke-light px-5 py-4 transition hover:border-stroke hover:shadow-card"
            >
              <div className="flex items-center justify-between">
                <span className="text-[17px] font-medium">{p.title}</span>
                <Icon name="arrow-right" size={16} className="text-tertiary transition group-hover:translate-x-0.5" />
              </div>
              {p.summary && <div className="mt-1 text-footnote text-secondary">{p.summary}</div>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
