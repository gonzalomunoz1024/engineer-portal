import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { loadGlossary } from '../lib/glossary'
import { markTerms, termMatcher } from '../lib/terms'
import type { Term } from '../types'
import { Icon } from './ui/Icons'

interface Marks {
  /** underlines the glossary's words inside a freshly rendered block of text */
  mark: (el: HTMLElement) => void
}

const Ctx = createContext<Marks | null>(null)

/** Inside a GlossaryScope, text blocks call this after rendering. Elsewhere it is null and nothing is marked. */
export function useTermMarks(): Marks | null {
  return useContext(Ctx)
}

/**
 * Wraps a page a person reads. Each glossary word is underlined the first time the page uses it;
 * pointing at it, tabbing to it or tapping it shows what it means, without leaving the page.
 */
export function GlossaryScope({ children }: { children: ReactNode }) {
  const [terms, setTerms] = useState<Term[]>([])
  const claimed = useRef(new Map<string, Element>())
  const [open, setOpen] = useState<{ term: Term; at: DOMRect } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let live = true
    loadGlossary().then((t) => live && setTerms(t))
    return () => {
      live = false
    }
  }, [])

  const marks = useMemo<Marks | null>(() => {
    if (terms.length === 0) return null
    const m = termMatcher(terms)
    return { mark: (el) => void markTerms(el, m, claimed.current) }
  }, [terms])

  const byId = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms])
  const termAt = (target: EventTarget | null) => {
    const el = target instanceof Element ? target.closest<HTMLElement>('[data-term]') : null
    const term = el ? byId.get(el.dataset.term ?? '') : undefined
    return el && term ? { term, at: el.getBoundingClientRect() } : null
  }
  const show = (target: EventTarget | null, wait: number) => {
    const next = termAt(target)
    if (!next) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(next), wait)
  }
  const hideSoon = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(null), 180)
  }

  // the card belongs to a spot on the page: it goes when the page scrolls or Escape is pressed
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <Ctx.Provider value={marks}>
      <div
        onMouseOver={(e) => show(e.target, 150)}
        onMouseOut={(e) => termAt(e.target) && hideSoon()}
        onFocus={(e) => show(e.target, 0)}
        onBlur={(e) => termAt(e.target) && hideSoon()}
        onClick={(e) => show(e.target, 0)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && termAt(e.target) && (e.preventDefault(), show(e.target, 0))}
      >
        {children}
      </div>
      {open && (
        <TermCard term={open.term} at={open.at} onEnter={() => window.clearTimeout(timer.current)} onLeave={hideSoon} />
      )}
    </Ctx.Provider>
  )
}

const WIDTH = 320

function TermCard({ term, at, onEnter, onLeave }: { term: Term; at: DOMRect; onEnter: () => void; onLeave: () => void }) {
  const left = Math.max(12, Math.min(at.left, window.innerWidth - WIDTH - 12))
  // below the word when there is room, otherwise above it
  const below = at.bottom + 190 < window.innerHeight || at.top < 190
  const internal = term.link?.startsWith('/')
  // drawn on the body: the page it belongs to slides in with a transform, and inside a transformed
  // element "fixed" would be measured from that element instead of the window
  return createPortal(
    <div
      role="tooltip"
      data-term-card
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className="material-panel animate-fade-in fixed z-50 rounded-xl border border-stroke-light p-4 shadow-lg"
      style={{ left, width: WIDTH, ...(below ? { top: at.bottom + 8 } : { bottom: window.innerHeight - at.top + 8 }) }}
    >
      <div className="text-[15px] font-semibold tracking-tight">{term.term}</div>
      <p className="mt-1 text-footnote leading-relaxed text-secondary">{term.meaning}</p>
      <div className="mt-3 flex items-center gap-4 text-caption font-medium">
        {term.link && (internal ? (
          <Link to={term.link} className="inline-flex items-center gap-1 text-accent hover:underline">Read more <Icon name="arrow-right" size={12} /></Link>
        ) : (
          <a href={term.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">Read more <Icon name="external" size={12} /></a>
        ))}
        <Link to={`/glossary#${encodeURIComponent(term.id)}`} className="text-tertiary hover:text-secondary">Glossary</Link>
      </div>
    </div>,
    document.body,
  )
}
