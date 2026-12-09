import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { PopoverPanel } from '../components/ui/Overlay'
import { useDismiss } from '../hooks/useDismiss'
import { cx } from '../lib/cx'
import { INSERTS, type Insert } from './inserts'

/** The one way to add anything: a + that opens a short, searchable menu. */
export function Inserter({ onPick, variant = 'line', open: openProp, onOpenChange }: {
  onPick: (i: Insert) => void
  variant?: 'line' | 'big'
  open?: boolean
  onOpenChange?: (o: boolean) => void
}) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOpenState(o))
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  return (
    <div ref={ref} className={cx('relative', variant === 'line' ? 'group/ins h-6' : '')}>
      {variant === 'line' ? (
        <div className={cx('absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center gap-2 transition-opacity', open ? 'opacity-100' : 'opacity-0 group-hover/ins:opacity-100 focus-within:opacity-100')}>
          <div className="h-px flex-1 bg-accent/40" />
          <button
            onClick={() => setOpen(!open)}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white shadow-sm transition hover:scale-110"
            aria-label="Add a block here"
          >
            <Icon name="plus" size={14} strokeWidth={2.2} />
          </button>
          <div className="h-px flex-1 bg-accent/40" />
        </div>
      ) : (
        <button
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-stroke px-5 py-4 text-left text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white"><Icon name="plus" size={16} strokeWidth={2.2} /></span>
          <span>
            <span className="block text-body font-medium">Add a block</span>
            <span className="block text-footnote text-tertiary">Text, steps, images, callouts, or live data from an API</span>
          </span>
        </button>
      )}
      {open && <Menu onPick={(i) => { setOpen(false); onPick(i) }} />}
    </div>
  )
}

function Menu({ onPick }: { onPick: (i: Insert) => void }) {
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? INSERTS.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(s)) : INSERTS
  }, [q])
  useEffect(() => setAt(0), [q])

  const groups: [string, Insert[]][] = [
    ['Write', list.filter((i) => i.group === 'write')],
    ['Live from an API', list.filter((i) => i.group === 'live')],
  ]
  return (
    <PopoverPanel className="absolute top-full left-1/2 z-40 mt-2 w-[min(560px,92vw)] -translate-x-1/2 p-2">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(list.length - 1, a + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)) }
          if (e.key === 'Enter' && list[at]) onPick(list[at])
        }}
        placeholder="What do you want to add?"
        className="field mb-1"
      />
      {list.length === 0 && <div className="px-3 py-6 text-center text-footnote text-tertiary">Nothing matches “{q}”.</div>}
      {groups.filter(([, items]) => items.length > 0).map(([name, items]) => (
        <div key={name} className="mt-1.5">
          <div className="px-2.5 pb-1 text-caption2 font-medium tracking-wide text-tertiary uppercase">{name}</div>
          <div className="grid grid-cols-2 gap-0.5">
            {items.map((i) => {
              const idx = list.indexOf(i)
              return (
                <button
                  key={i.key}
                  onMouseEnter={() => setAt(idx)}
                  onClick={() => onPick(i)}
                  className={cx('flex items-start gap-3 rounded-lg px-2.5 py-2 text-left', idx === at && 'bg-accent-tint')}
                >
                  <span className={cx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', i.group === 'live' ? 'bg-accent-tint text-accent' : 'bg-surface-secondary text-secondary')}>
                    <Icon name={i.icon} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-footnote font-medium">{i.label}</span>
                    <span className="block truncate text-caption text-tertiary">{i.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </PopoverPanel>
  )
}
