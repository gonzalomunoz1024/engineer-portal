import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { loadGlossary } from '../lib/glossary'
import { favourites, recents } from '../lib/shelf'
import type { LearningPath, SearchHit, TagCount, Term } from '../types'
import { Icon, type IconName } from './ui/Icons'
import { Modal, useOverlayClose } from './ui/Overlay'

export interface Command {
  id: string
  label: string
  hint?: string
  icon: IconName
  run: () => void
}

/** ⌘K or / anywhere outside a text field. */
export function useCommandK(onOpen: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpen()
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        onOpen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onOpen])
}

export function CommandPalette({ onClose, commands }: { onClose: () => void; commands: Command[] }) {
  return (
    <Modal onClose={onClose} width="max-w-xl" align="top">
      <PaletteBody commands={commands} />
    </Modal>
  )
}

interface Item {
  key: string
  group: string
  label: string
  hint?: string
  /** the words around a match in the page's text */
  detail?: string
  icon: IconName
  run: () => void
}

function PaletteBody({ commands }: { commands: Command[] }) {
  const close = useOverlayClose()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  // small lists the palette matches by itself: the words, the tags and the paths
  const [terms, setTerms] = useState<Term[]>([])
  const [tags, setTags] = useState<TagCount[]>([])
  const [paths, setPaths] = useState<LearningPath[]>([])
  useEffect(() => {
    loadGlossary().then(setTerms).catch(() => {})
    api.tags().then(setTags).catch(() => {})
    api.paths().then(setPaths).catch(() => {})
  }, [])

  useEffect(() => {
    if (!q.trim()) {
      setHits([])
      setSearching(false)
      return
    }
    let cancelled = false
    setSearching(true)
    const t = setTimeout(() => {
      api
        .search(q)
        .then((h) => !cancelled && setHits(h))
        .catch(() => !cancelled && setHits([]))
        .finally(() => !cancelled && setSearching(false))
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  const items: Item[] = useMemo(() => {
    const go = (fn: () => void) => () => {
      fn()
      close()
    }
    const found: Item[] = hits.map((h) => ({
      key: `${h.kind}:${h.id}`,
      // one list, best match first: the server has already ranked products and pages together
      group: 'Results',
      label: h.title,
      hint: h.kind === 'space' ? 'Product' : h.subtitle,
      detail: h.snippet,
      icon: h.kind === 'space' ? 'grid' : 'doc',
      run: go(() => navigate(h.kind === 'space' ? `/s/${h.spaceSlug}` : `/s/${h.spaceSlug}/${h.pageSlug}`)),
    }))
    // an action shows when every typed word starts one of its words: letters scattered through a
    // sentence ("rego" in "describe a page for…") are not a match anyone meant
    const typed = q.toLowerCase().split(/\s+/).filter(Boolean)
    const actions: Item[] = commands
      .filter((c) => {
        const words = c.label.toLowerCase().split(/[^a-z0-9]+/)
        return typed.every((t) => words.some((w) => w.startsWith(t)))
      })
      .map((c) => ({ key: c.id, group: 'Actions', label: c.label, hint: c.hint, icon: c.icon, run: go(c.run) }))
    const text = q.trim().toLowerCase()
    if (!text) {
      // nothing typed yet: the reader's own pages come first
      const own = (group: string, icon: IconName, list: ReturnType<typeof favourites>): Item[] =>
        list.slice(0, 5).map((p) => ({ key: `${group}:${p.id}`, group, label: p.title, hint: p.spaceName, icon, run: go(() => navigate(`/s/${p.spaceSlug}/${p.slug}`)) }))
      const starred = favourites()
      const starredIds = new Set(starred.map((p) => p.id))
      return [...own('Favourites', 'star', starred), ...own('Recently viewed', 'history', recents().filter((p) => !starredIds.has(p.id))), ...actions]
    }
    const names = (t: Term) => [t.term, ...t.aliases].map((n) => n.toLowerCase())
    const word = (t: Term): Item => ({
      key: `term:${t.id}`,
      group: 'Glossary',
      label: t.term,
      hint: 'What it means',
      detail: t.meaning,
      icon: 'book',
      run: go(() => navigate(`/glossary#${t.id}`)),
    })
    // the word itself, typed whole, is answered first: its meaning is right there in the list
    const exact = terms.filter((t) => names(t).includes(text)).map(word)
    const near = text.length < 2 ? [] : terms.filter((t) => !names(t).includes(text) && names(t).some((n) => n.split(/\s+/).some((w) => w.startsWith(text)))).slice(0, 3).map((t) => ({ ...word(t), group: 'Related words' }))
    const tagged: Item[] = text.length < 2 ? [] : tags
      .filter((t) => t.tag.split(/[\s-]+/).some((w) => w.startsWith(text.replace(/^#/, ''))) || t.tag.startsWith(text.replace(/^#/, '')))
      .slice(0, 3)
      .map((t) => ({ key: `tag:${t.tag}`, group: 'Tags', label: t.tag, hint: `${t.pages} ${t.pages === 1 ? 'page' : 'pages'}`, icon: 'tag', run: go(() => navigate(`/tags/${encodeURIComponent(t.tag)}`)) }))
    const onPaths: Item[] = text.length < 2 ? [] : paths
      .filter((p) => typed.every((w) => p.title.toLowerCase().split(/[^a-z0-9]+/).some((x) => x.startsWith(w))))
      .slice(0, 3)
      .map((p) => ({ key: `path:${p.id}`, group: 'Paths', label: p.title, hint: `${p.steps.length} steps`, icon: 'signpost', run: go(() => navigate(`/paths/${p.slug}`)) }))
    return [...exact, ...found, ...near, ...tagged, ...onPaths, ...actions]
  }, [hits, commands, q, navigate, close, terms, tags, paths])

  useEffect(() => setActive(0), [q])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(items.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[active]?.run()
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  let lastGroup = ''
  return (
    <div onKeyDown={onKey}>
      <div className="flex items-center gap-3 border-b border-stroke-light px-5 py-4">
        <Icon name="search" size={20} className="text-tertiary" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search pages, products, words and actions"
          className="no-focus-ring flex-1 bg-transparent text-[17px] outline-none placeholder:text-tertiary"
        />
      </div>
      <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
        {items.length === 0 && (
          <div className="px-3 py-8 text-center text-footnote text-tertiary">{searching ? 'Searching…' : `Nothing matches “${q.trim()}”`}</div>
        )}
        {items.map((it, i) => {
          const header = it.group !== lastGroup ? it.group : null
          lastGroup = it.group
          return (
            <div key={it.key}>
              {header && <div className="px-3 pt-2 pb-1 text-caption2 font-medium uppercase tracking-wide text-tertiary">{header}</div>}
              <button
                data-idx={i}
                onMouseEnter={() => setActive(i)}
                onClick={it.run}
                className={cx(
                  'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left',
                  it.detail && 'items-start',
                  i === active ? 'bg-accent text-white' : 'text-primary',
                )}
              >
                <Icon name={it.icon} size={17} className={cx(i === active ? 'text-white' : 'text-tertiary', it.detail && 'mt-0.5')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{it.label}</span>
                  {it.detail && <span className={cx('mt-0.5 line-clamp-2 text-footnote', i === active ? 'text-white/80' : 'text-secondary')}>{it.detail}</span>}
                </span>
                {it.hint && <span className={cx('shrink-0 truncate text-footnote', i === active ? 'text-white/80' : 'text-tertiary')}>{it.hint}</span>}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
