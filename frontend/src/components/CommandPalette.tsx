import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { fuzzyMatch } from '../lib/fuzzy'
import type { SearchHit } from '../types'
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
  icon: IconName
  run: () => void
}

function PaletteBody({ commands }: { commands: Command[] }) {
  const close = useOverlayClose()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!q.trim()) {
      setHits([])
      return
    }
    let cancelled = false
    const t = setTimeout(() => {
      api.search(q).then((h) => !cancelled && setHits(h)).catch(() => !cancelled && setHits([]))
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
      group: h.kind === 'space' ? 'Products' : 'Pages',
      label: h.title,
      hint: h.subtitle,
      icon: h.kind === 'space' ? 'grid' : 'doc',
      run: go(() => navigate(h.kind === 'space' ? `/s/${h.spaceSlug}` : `/s/${h.spaceSlug}/${h.pageSlug}`)),
    }))
    const actions: Item[] = commands
      .map((c) => ({ c, m: fuzzyMatch(q, c.label) }))
      .filter((x) => x.m)
      .sort((a, b) => b.m!.score - a.m!.score)
      .map(({ c }) => ({ key: c.id, group: 'Actions', label: c.label, hint: c.hint, icon: c.icon, run: go(c.run) }))
    return [...found, ...actions]
  }, [hits, commands, q, navigate, close])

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
          placeholder="Search pages, products and actions"
          className="no-focus-ring flex-1 bg-transparent text-[17px] outline-none placeholder:text-tertiary"
        />
      </div>
      <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
        {items.length === 0 && <div className="px-3 py-8 text-center text-footnote text-tertiary">No matches</div>}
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
                  i === active ? 'bg-accent text-white' : 'text-primary',
                )}
              >
                <Icon name={it.icon} size={17} className={i === active ? 'text-white' : 'text-tertiary'} />
                <span className="flex-1 truncate text-[15px]">{it.label}</span>
                {it.hint && <span className={cx('truncate text-footnote', i === active ? 'text-white/80' : 'text-tertiary')}>{it.hint}</span>}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
