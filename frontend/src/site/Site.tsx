import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { brand } from './brand'
import { PAGES, SECTIONS, TUTORIAL_STEPS, sectionOf, type SitePage } from './pages'
import { SiteShell, type ShellNavSection, type ShellSearchEntry } from './shell/SiteShell'
import { Icon } from './shell/icons'
import { DocHeader, Button } from './ui'
import './content.css'

const NAV: ShellNavSection[] = SECTIONS.map((s) => ({
  to: s.pages[0].path,
  label: s.label,
  icon: s.icon,
  items: s.pages.length > 1 ? s.pages.map((p) => ({ to: p.path, label: p.nav, badge: p.step ? String(p.step) : undefined })) : undefined,
}))

/** The LightSpeed documentation site: the shell, with this site's pages inside it. */
export function Site() {
  useBrandTokens()
  const search = useSearchIndex()
  useArrival()
  return (
    <SiteShell
      brand={brand}
      nav={NAV}
      search={search}
      footer={
        <>
          <span>LightSpeed documentation. Internal use only.</span>
          <Link to="/tutorial">Tutorial</Link>
          <Link to="/api-docs">API documentation</Link>
          <Link to="/tutorial/faq">FAQ</Link>
        </>
      }
    >
      <Routes>
        {PAGES.map((p) => (
          <Route key={p.path} path={p.path} element={p.bare ? p.element : <DocFrame page={p} />} />
        ))}
        <Route path="*" element={<Missing />} />
      </Routes>
    </SiteShell>
  )
}

/**
 * Pages made in the page builder take their colours from the document's tokens. While the site is
 * showing, those tokens are the brand's, in the light theme, so such a page looks like the site.
 */
function useBrandTokens() {
  // during the first render, before any builder page reads the tokens
  useState(() => {
    document.documentElement.classList.add('ls-brand')
    document.documentElement.classList.remove('dark')
  })
  useEffect(() => {
    document.documentElement.classList.add('ls-brand')
    return () => document.documentElement.classList.remove('ls-brand')
  }, [])
}

/** On every new page: name the tab, go to the top (or to the linked heading) and put focus on the page's heading. */
function useArrival() {
  const { pathname, hash } = useLocation()
  const arrivedAt = useRef(pathname + hash)
  useEffect(() => {
    const page = PAGES.find((p) => p.path === pathname)
    document.title = page && page.path !== '/' ? `${page.title} · ${brand.product} documentation` : `${brand.product} documentation`
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) {
      target.scrollIntoView()
      return
    }
    // the page the browser opened starts at the top by itself, with the skip link first in line
    if (arrivedAt.current === pathname + hash) return
    arrivedAt.current = ''

    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('#main h1')?.focus({ preventScroll: true })
  }, [pathname, hash])
}

/** Search finds a page by its title first, then by any word on it. The page text is read once, when the browser is idle. */
function useSearchIndex(): ShellSearchEntry[] {
  const base = useMemo(
    () => PAGES.map((p) => ({ to: p.path, title: p.path === '/' ? 'Home' : p.title, section: sectionOf(p).label, text: `${p.nav} ${p.keywords ?? ''}` })),
    [],
  )
  const [entries, setEntries] = useState<ShellSearchEntry[]>(base)
  useEffect(() => {
    let cancelled = false
    const build = async () => {
      const [{ renderToStaticMarkup }, { MemoryRouter }] = await Promise.all([import('react-dom/server'), import('react-router-dom')])
      const full = PAGES.map((p, i) => {
        const html = renderToStaticMarkup(<MemoryRouter>{p.element}</MemoryRouter>)
        const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
        return { ...base[i], text: `${base[i].text} ${text}` }
      })
      if (!cancelled) setEntries(full)
    }
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600))
    idle(() => void build().catch(() => undefined))
    return () => {
      cancelled = true
    }
  }, [base])
  return entries
}

function DocFrame({ page }: { page: SitePage }) {
  const section = sectionOf(page)
  const i = section.pages.indexOf(page)
  const prev = section.pages[i - 1]
  const next = section.pages[i + 1]
  const toc = useToc(page.path)

  return (
    <div className={'ls-doc' + (toc.items.length < 2 ? ' no-toc' : '')}>
      <div className="ls-doc-col">
        <nav className="ls-crumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link to="/">Home</Link><Icon name="right" size={14} /></li>
            {i > 0 && <li><Link to={section.pages[0].path}>{section.label}</Link><Icon name="right" size={14} /></li>}
            <li aria-current="page">{i > 0 ? page.nav : section.label}</li>
          </ol>
        </nav>
        {page.step && <StepTrail current={page.step} />}
        <article className="ls-prose">{page.element}</article>
        <nav className="ls-pager" aria-label="Previous and next page">
          {prev && (
            <Link to={prev.path} className="is-prev">
              <small>Previous</small>
              <strong><Icon name="back" size={18} />{prev.step ? `Step ${prev.step}: ` : ''}{prev.nav}</strong>
            </Link>
          )}
          {next && (
            <Link to={next.path} className="is-next">
              <small>Next</small>
              <strong>{next.step ? `Step ${next.step}: ` : ''}{next.nav}<Icon name="arrow" size={18} /></strong>
            </Link>
          )}
        </nav>
      </div>
      {toc.items.length >= 2 && (
        <aside className="ls-toc" aria-labelledby="toc-title">
          <h2 id="toc-title">On this page</h2>
          <ul>
            {toc.items.map((h) => (
              <li key={h.id}><a href={`#${h.id}`} aria-current={toc.active === h.id ? 'true' : undefined}>{h.text}</a></li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}

/** The four steps of the tutorial, always in view on a step page: where you are, what is done, what is left. */
function StepTrail({ current }: { current: number }) {
  return (
    <nav className="ls-trail" aria-label="Tutorial steps">
      <ol>
        {TUTORIAL_STEPS.map((s) => (
          <li key={s.path}>
            <Link to={s.path} aria-current={s.step === current ? 'step' : undefined} className={s.step! < current ? 'is-done' : undefined}>
              <span className="ls-trail-n" aria-hidden="true">{s.step! < current ? <Icon name="check" size={15} /> : s.step}</span>
              <span>
                <span className="ls-visually-hidden">Step {s.step}{s.step! < current ? ', done' : ''}: </span>
                {s.nav}
                {s.step === 2 && <small>Optional</small>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The headings of the page that is showing, and the one being read. */
function useToc(path: string) {
  const [items, setItems] = useState<{ id: string; text: string }[]>([])
  const [active, setActive] = useState('')
  useEffect(() => {
    const read = () => {
      const hs = [...document.querySelectorAll<HTMLElement>('#main [data-toc]')]
      setItems(hs.map((h) => ({ id: h.id, text: (h.textContent ?? '').replace(/^\d+Step \d+: /, '') })))
      return hs
    }
    let hs = read()
    // a page that loads its content (the API reference) gets its headings a moment later
    const mo = new MutationObserver(() => {
      const n = document.querySelectorAll('#main [data-toc]').length
      if (n !== hs.length) hs = read()
    })
    const main = document.getElementById('main')
    if (main) mo.observe(main, { childList: true, subtree: true })
    const onScroll = () => {
      let cur = hs[0]?.id ?? ''
      for (const h of hs) if (h.getBoundingClientRect().top < 140) cur = h.id
      setActive(cur)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      mo.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [path])
  return { items, active }
}

function Missing() {
  return (
    <div className="ls-doc no-toc">
      <article className="ls-prose">
        <DocHeader title="We can't find that page" lead="The address may be mistyped, or the page may have moved." />
        <div className="ls-actions">
          <Button to="/">Go to the home page</Button>
          <Button to="/tutorial" variant="secondary">Start the tutorial</Button>
        </div>
      </article>
    </div>
  )
}
