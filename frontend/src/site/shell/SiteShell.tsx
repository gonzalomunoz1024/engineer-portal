import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Icon, type IconName } from './icons'
import './shell.css'

/**
 * The website shell: brand bar, left navigation, search, main area and footer.
 *
 * It knows nothing about LightSpeed. Give it a brand, a navigation tree and the list of things
 * search can find, and put the page inside it. Another product's documentation site uses the
 * same component with its own three props.
 */
export type ShellBrand = {
  /** The company wordmark, set in the bar's serif capitals. */
  company: string
  /** The product this site documents. */
  product: string
  /** One short line under the product name. */
  tagline: string
}

export type ShellNavItem = { to: string; label: string; badge?: string }
export type ShellNavSection = { to: string; label: string; icon: IconName; items?: ShellNavItem[] }
export type ShellSearchEntry = { to: string; title: string; section: string; text: string }

const COLLAPSED_KEY = 'site-shell-nav-collapsed'

export function SiteShell({
  brand,
  nav,
  search,
  footer,
  children,
}: {
  brand: ShellBrand
  nav: ShellNavSection[]
  search: ShellSearchEntry[]
  footer?: ReactNode
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1')
  const [drawer, setDrawer] = useState(false)
  const narrow = useNarrow()
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0'), [collapsed])
  // a page was chosen: the drawer has done its job
  useEffect(() => setDrawer(false), [pathname])
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawer(false)
        menuButton.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  const open = narrow ? drawer : !collapsed
  const toggle = () => (narrow ? setDrawer((d) => !d) : setCollapsed((c) => !c))

  return (
    <div className={'ls-shell' + (open ? ' is-nav-open' : ' is-nav-closed')}>
      <a className="ls-skip" href="#main">Skip to main content</a>
      <header className="ls-bar">
        <button ref={menuButton} type="button" className="ls-bar-button" onClick={toggle} aria-expanded={open} aria-controls="site-nav"
          aria-label={open ? 'Collapse navigation' : 'Expand navigation'}>
          <Icon name="menu" size={22} />
        </button>
        <Link to="/" className="ls-brand">
          <span className="ls-wordmark">{brand.company}</span>
          <span className="ls-brand-rule" aria-hidden="true" />
          <span className="ls-product">
            <span className="ls-product-name">{brand.product}</span>
            <span className="ls-product-tagline">{brand.tagline}</span>
          </span>
          <span className="ls-visually-hidden">, home</span>
        </Link>
        <div className="ls-bar-space" />
        <SiteSearch entries={search} />
      </header>

      {narrow && drawer && <div className="ls-scrim" onClick={() => setDrawer(false)} />}
      <nav id="site-nav" className="ls-nav" aria-label="Site" hidden={narrow && !drawer}>
        <ul className="ls-nav-list">
          {nav.map((section) => (
            <li key={section.to}>
              <NavLink to={section.to} end className="ls-nav-section" title={open ? undefined : section.label}>
                <Icon name={section.icon} />
                <span className="ls-nav-label">{section.label}</span>
              </NavLink>
              {open && section.items && (
                <ul className="ls-nav-items">
                  {section.items.map((item) => (
                    <li key={item.to}>
                      <NavLink to={item.to} end className="ls-nav-item">
                        {item.badge && <span className="ls-nav-badge" aria-hidden="true">{item.badge}</span>}
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <div className="ls-body">
        <main id="main" className="ls-main" tabIndex={-1}>
          {children}
        </main>
        {footer && <footer className="ls-footer">{footer}</footer>}
      </div>
    </div>
  )
}

function useNarrow(): boolean {
  const query = '(max-width: 900px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

/** Search across every page of the site. A combobox: type, arrow down, Enter. */
function SiteSearch({ entries }: { entries: ShellSearchEntry[] }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return entries
      .map((e) => {
        const title = e.title.toLowerCase()
        const all = `${title} ${e.section.toLowerCase()} ${e.text.toLowerCase()}`
        if (!words.every((w) => all.includes(w))) return null
        // a word in the title counts most; after that, the page that says it most often
        const said = words.reduce((n, w) => n + Math.min(all.split(w).length - 1, 20), 0)
        return { e, score: words.filter((w) => title.includes(w)).length * 100 + said }
      })
      .filter((r): r is { e: ShellSearchEntry; score: number } => r !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((r) => r.e)
  }, [q, entries])

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const slash = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', slash)
    return () => {
      document.removeEventListener('mousedown', away)
      document.removeEventListener('keydown', slash)
    }
  }, [])

  const go = (to: string) => {
    setOpen(false)
    setQ('')
    input.current?.blur()
    navigate(to)
  }
  const showing = open && q.trim().length > 0

  return (
    <div className="ls-search" ref={box} role="search">
      <Icon name="search" size={18} />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Search the documentation"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing && results[active] ? `${listId}-${active}` : undefined}
        placeholder="Search"
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, results.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && results[active]) {
            e.preventDefault()
            go(results[active].to)
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      <ul id={listId} role="listbox" aria-label="Search results" className="ls-search-results" hidden={!showing}>
        {results.map((r, i) => (
          <li key={r.to} id={`${listId}-${i}`} role="option" aria-selected={i === active}
            className={i === active ? 'is-active' : undefined}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => {
              e.preventDefault()
              go(r.to)
            }}>
            <span className="ls-search-title">{r.title}</span>
            <span className="ls-search-section">{r.section}</span>
          </li>
        ))}
        {showing && results.length === 0 && <li className="ls-search-empty" role="option" aria-selected="false" aria-disabled="true">No page matches “{q.trim()}”.</li>}
      </ul>
      <span className="ls-visually-hidden" role="status">
        {showing ? `${results.length} result${results.length === 1 ? '' : 's'}` : ''}
      </span>
    </div>
  )
}
