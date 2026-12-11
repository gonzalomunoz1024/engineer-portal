import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import type { PageSummary, Space, TagCount } from '../types'

/** Every published page that carries one tag, whichever product it lives in. */
export function TagPage() {
  const { tag = '' } = useParams()
  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [spaces, setSpaces] = useState<Space[]>([])
  const [tags, setTags] = useState<TagCount[]>([])

  useEffect(() => {
    document.title = `${tag} · Engineering Portal`
    setPages(null)
    Promise.all([api.allPages(), api.spaces(), api.tags()])
      .then(([all, s, t]) => {
        setSpaces(s)
        setTags(t)
        setPages(all.filter((p) => p.published && p.tags.includes(tag)))
      })
      .catch(() => setPages([]))
  }, [tag])

  const groups = useMemo(() => {
    const out: { space: Space; pages: PageSummary[] }[] = []
    for (const s of spaces) {
      const mine = (pages ?? []).filter((p) => p.spaceId === s.id).sort((a, b) => a.title.localeCompare(b.title))
      if (mine.length > 0) out.push({ space: s, pages: mine })
    }
    return out
  }, [pages, spaces])

  const count = pages?.length ?? 0
  const others = tags.filter((t) => t.tag !== tag)

  return (
    <main className="animate-fade-in mx-auto max-w-[760px] px-5 pt-10 pb-24 sm:pt-16">
      <div className="inline-flex items-center gap-1.5 text-footnote text-tertiary"><Icon name="tag" size={14} /> Tag</div>
      <h1 className="mt-1 text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">{tag}</h1>
      {pages && (
        <p className="mt-3 text-title3 leading-snug text-secondary">
          {count === 0 ? 'No published page carries this tag yet.' : `${count} ${count === 1 ? 'page' : 'pages'} across ${groups.length} ${groups.length === 1 ? 'product' : 'products'}.`}
        </p>
      )}

      {pages === null && <div className="mt-10 space-y-3"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>}

      <div className="mt-10 space-y-10">
        {groups.map(({ space, pages: list }) => (
          <section key={space.id} data-tag-group={space.slug}>
            <Link to={`/s/${space.slug}`} className="mb-3 inline-flex items-center gap-2.5 hover:underline">
              <span className="flex h-7 w-7 items-center justify-center rounded-md text-[14px]" style={{ background: accentTint(space.accent), color: accentVar(space.accent) }}>
                {space.icon || space.name.charAt(0)}
              </span>
              <span className="text-[17px] font-semibold tracking-tight">{space.name}</span>
            </Link>
            <div className="divide-y divide-stroke-light overflow-hidden rounded-xl border border-stroke-light">
              {list.map((p) => (
                <Link key={p.id} to={`/s/${space.slug}/${p.slug}`} className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-surface-secondary">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium">{p.title}</span>
                    {p.summary && <span className="block truncate text-footnote text-tertiary">{p.summary}</span>}
                  </span>
                  <Icon name="arrow-right" size={15} className="shrink-0 text-tertiary transition group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      {others.length > 0 && (
        <section className="mt-16">
          <div className="mb-3 text-caption font-semibold text-tertiary">Other tags</div>
          <TagCloud tags={others} />
        </section>
      )}
    </main>
  )
}

export function TagCloud({ tags }: { tags: TagCount[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((t) => (
        <Link key={t.tag} to={`/tags/${encodeURIComponent(t.tag)}`} data-tag={t.tag}
          className="inline-flex items-center gap-2 rounded-full bg-surface-secondary px-3.5 py-1.5 text-footnote text-secondary transition hover:bg-accent-tint hover:text-accent">
          {t.tag} <span className="text-caption text-tertiary">{t.pages}</span>
        </Link>
      ))}
    </div>
  )
}
