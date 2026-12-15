import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { loadGlossary } from '../lib/glossary'
import { escapeHtml, highlight } from '../lib/highlight'
import { renderMarkdown } from '../lib/markdown'
import { isTypedTable, tableText } from '../lib/typedTable'
import type { Block } from '../types'
import { drawDiagram, diagramError } from './Diagram'
import RUNTIME from './frameRuntime.js?raw'

/**
 * HTML pages and widgets, usually built by someone's AI agent from the portal skill
 * (GET /v1/agent/skill). They run in a sandboxed frame: scripts run, but the frame has no access
 * to the portal's cookies, storage or DOM. The only way out is the `portal` bridge
 * (frameRuntime.js): GET requests run through the portal's invoke proxy, so secrets never reach
 * the page, and the portal's own features (coloured code, diagrams, glossary words, shared
 * blocks, an API's reference, links to pages) are asked for by message and answered here.
 *
 * The portal's design tokens are passed in as short CSS variables, with base styles for plain
 * HTML, so an agent's page looks native in light and dark without knowing our CSS.
 */

/** short name in the frame -> portal token it reads */
const TOKENS: Record<string, string> = {
  '--text': '--color-text-primary',
  '--text-2': '--color-text-secondary',
  '--text-3': '--color-text-tertiary',
  '--surface': '--color-surface',
  '--surface-2': '--color-surface-secondary',
  '--line': '--color-stroke',
  '--line-light': '--color-stroke-light',
  '--accent': '--color-accent',
  '--accent-tint': '--color-accent-tint',
  '--ok': '--color-healthy',
  '--ok-bg': '--color-healthy-bg',
  '--warn': '--color-warning',
  '--warn-bg': '--color-warning-bg',
  '--bad': '--color-critical',
  '--bad-bg': '--color-critical-bg',
  '--note-bg': '--color-neutral-bg',
  '--radius': '--radius-md',
  '--radius-lg': '--radius-lg',
  '--shadow': '--shadow-card',
  '--font': '--font-sans',
  '--mono': '--font-mono',
}

const FALLBACK: Record<string, string> = { '--radius': '10px', '--radius-lg': '14px', '--font': 'system-ui, sans-serif', '--mono': 'ui-monospace, monospace' }

export const BASE_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent;color:var(--text);font:16px/1.6 var(--font);letter-spacing:-.022em;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body{padding:2px 2px 4px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;font-weight:600;margin:0 0 .5em}
h2{font-size:22px;line-height:1.25;letter-spacing:-.01em;font-weight:600;margin:1.6em 0 .5em}
h3{font-size:17px;line-height:1.3;font-weight:600;margin:1.4em 0 .4em}
body>:first-child,body>:first-child>:first-child{margin-top:0}
p{margin:0 0 1em}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
ul,ol{padding-left:1.3em;margin:0 0 1em}li{margin:.3em 0}
hr{border:0;border-top:1px solid var(--line-light);margin:2em 0}
code,pre{letter-spacing:0}
code{font:13px var(--mono);background:var(--surface-2);padding:.15em .4em;border-radius:6px}
pre{font:13px/1.55 var(--mono);background:var(--surface-2);padding:14px 16px;border-radius:var(--radius);overflow:auto;margin:0 0 1em}pre code{background:none;padding:0}
table{width:100%;border-collapse:collapse;font-size:14px;margin:0 0 1em}
th{text-align:left;font-weight:500;color:var(--text-3);font-size:12px;padding:8px 10px;border-bottom:1px solid var(--line)}
td{padding:10px;border-bottom:1px solid var(--line-light);vertical-align:top}
img{max-width:100%;border-radius:var(--radius)}
button,.button{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:14px;font-weight:500;padding:7px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--text);cursor:pointer;text-decoration:none}
button:hover,.button:hover{background:var(--surface-2);text-decoration:none}
button.primary,.button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
input,select,textarea{font:inherit;font-size:14px;padding:7px 11px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--text);outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-tint)}
.card{background:var(--surface);border:1px solid var(--line-light);border-radius:var(--radius-lg);padding:18px 20px;box-shadow:var(--shadow)}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.muted{color:var(--text-2)}.small{font-size:13px;color:var(--text-3)}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;line-height:1.6;padding:1px 9px;border-radius:999px;background:var(--note-bg);color:var(--text-2)}
.pill::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}
.pill.ok{background:var(--ok-bg)}.pill.warn{background:var(--warn-bg)}.pill.bad{background:var(--bad-bg)}
.stat{font-size:34px;font-weight:600;letter-spacing:-.02em;line-height:1.1}.stat-label{font-size:13px;color:var(--text-2);margin-top:4px}
.callout{padding:12px 16px;border-radius:var(--radius);background:var(--note-bg);color:var(--text)}
.callout.ok{background:var(--ok-bg)}.callout.warn{background:var(--warn-bg)}.callout.bad{background:var(--bad-bg)}
.skeleton{background:var(--surface-2);border-radius:8px;min-height:1em;animation:portal-pulse 1.4s ease-in-out infinite}
@keyframes portal-pulse{50%{opacity:.45}}
.hljs-comment,.hljs-quote{color:var(--code-comment);font-style:italic}
.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-doctag,.hljs-name{color:var(--code-keyword);font-weight:500}
.hljs-string,.hljs-regexp,.hljs-template-tag{color:var(--code-string)}
.hljs-number,.hljs-symbol,.hljs-bullet{color:var(--code-number)}
.hljs-title,.hljs-section,.hljs-selector-id,.hljs-selector-class{color:var(--code-title)}
.hljs-type,.hljs-built_in{color:var(--code-type)}
.hljs-attr,.hljs-attribute,.hljs-property,.hljs-variable,.hljs-template-variable,.hljs-params{color:var(--code-attr)}
.hljs-meta{color:var(--code-meta)}
.hljs-operator,.hljs-punctuation{color:var(--text-2)}
.hljs-addition{color:var(--ok);background:var(--ok-bg)}.hljs-deletion{color:var(--bad);background:var(--bad-bg)}
.diagram{overflow-x:auto;text-align:center;margin:0 0 1em}.diagram svg{display:inline-block;max-width:100%;height:auto}
.diagram svg :is(g,rect,polygon,path,circle,ellipse){filter:none!important}
.term{text-decoration:underline dotted var(--text-3);text-decoration-thickness:1.5px;text-underline-offset:4px;cursor:help;border-radius:3px}
.term:hover,.term:focus-visible{background:var(--note-bg);outline:none}
.term-card{position:absolute;z-index:10;background:var(--surface);border:1px solid var(--line-light);border-radius:var(--radius-lg);box-shadow:var(--shadow);padding:14px 16px;font-size:13px;line-height:1.5;text-align:left;animation:portal-in .15s ease-out}
.term-card strong{display:block;font-size:15px;font-weight:600;color:var(--text)}
.term-card p{margin:4px 0 10px;color:var(--text-2)}
.term-card div{display:flex;gap:16px;font-size:12px;font-weight:500}.term-card .quiet{color:var(--text-3)}
[data-portal-shared]:empty{display:none}
@keyframes portal-in{from{opacity:0;transform:translateY(2px)}}
`

const TONE: Record<string, string> = { success: ' ok', warning: ' warn', critical: ' bad' }

/**
 * A shared block as HTML for the frame, in the frame's own classes. Words only: the text is
 * rendered by the portal's Markdown (which cleans it), and table cells are escaped.
 */
export function sharedHtml(b: Block): string {
  const title = b.title ? `<h3>${escapeHtml(b.title)}</h3>` : ''
  if (isTypedTable(b)) {
    const t = tableText(b)
    const row = (cells: string[], tag: string) => `<tr>${cells.map((c) => `<${tag}>${escapeHtml(c)}</${tag}>`).join('')}</tr>`
    return `${title}<table><thead>${row(t.columns, 'th')}</thead><tbody>${t.rows.map((r) => row(r, 'td')).join('')}</tbody></table>`
  }
  if (b.type === 'diagram') return `${title}<pre class="mermaid">${escapeHtml(b.markdown ?? '')}</pre>`
  const words = renderMarkdown(b.markdown ?? '')
  if (b.type === 'callout') return `<div class="callout${TONE[String(b.options?.tone ?? '')] ?? ''}">${words}</div>`
  return words
}



/** The colours of code, by theme: the same palette the portal's own code blocks use. */
const CODE: Record<string, [light: string, dark: string]> = {
  '--code-comment': ['#5d6c79', '#6c7986'],
  '--code-keyword': ['#9b2393', '#fc5fa3'],
  '--code-string': ['#c41a16', '#fc6a5d'],
  '--code-number': ['#1c00cf', '#d0bf69'],
  '--code-title': ['#326d74', '#67b7a4'],
  '--code-type': ['#0b4f79', '#5dd8ff'],
  '--code-attr': ['#815f03', '#cc9768'],
  '--code-meta': ['#643820', '#fd8f3f'],
}

export function tokenCss(): string {
  const cs = getComputedStyle(document.documentElement)
  const lines = Object.entries(TOKENS).map(([short, token]) => {
    const v = cs.getPropertyValue(token).trim() || FALLBACK[short] || ''
    return `${short}:${v};`
  })
  const code = Object.entries(CODE).map(([name, [light, dark]]) => `${name}:${isDark() ? dark : light};`)
  return `:root{${lines.join('')}${code.join('')}color-scheme:${isDark() ? 'dark' : 'light'}}`
}

const isDark = () => document.documentElement.classList.contains('dark')

/** The full document for the frame: tokens, base styles and the runtime, then the author's HTML. */
export function buildSrcDoc(html: string, vars: Record<string, string>, opts: { runtime?: string } = {}): string {
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')
  // a function as the replacement, so a "$" in a reader's value is never read as a pattern
  const runtime = (opts.runtime ?? RUNTIME).replace('__VARS__', () => json(vars)).replace('__THEME__', () => json(isDark() ? 'dark' : 'light'))
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank">` +
    `<style id="portal-tokens">${tokenCss()}${BASE_CSS}</style><script>${runtime}</script>`
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + head)
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${head}</head>`)
  return `<!doctype html><html><head>${head}</head><body>${html}</body></html>`
}

/** What the page says about itself in its head: one sentence for under the title, and its tags. */
export function htmlMeta(html: string): { summary?: string; tags: string[] } {
  const meta = (name: string) => {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const attr = (a: string) => tag.match(new RegExp(`\\b${a}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((v) => v !== undefined)
      if (attr('name')?.toLowerCase() === name) return attr('content')?.replace(/\s+/g, ' ').trim()
    }
    return undefined
  }
  const tags = (meta('keywords') ?? '').split(',').map((t) => t.trim().replace(/^#+/, '').toLowerCase().slice(0, 32)).filter(Boolean)
  return { summary: meta('description') || undefined, tags: [...new Set(tags)].slice(0, 10) }
}

/** The title an agent suggested: <title>, else the first heading. */
export function htmlTitle(html: string): string {
  const pick = (re: RegExp) => html.match(re)?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  return pick(/<title[^>]*>([\s\S]*?)<\/title>/i) || pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || ''
}

function useTheme() {
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const mo = new MutationObserver(() => setDark(isDark()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return dark
}

export function HtmlFrame({ html, vars, title, minHeight = 80, pageId }: {
  html: string
  vars: Record<string, string>
  title?: string
  minHeight?: number
  /** set on a published page: reads then go through the page's own read-only endpoint */
  pageId?: string
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const navigate = useNavigate()
  const [height, setHeight] = useState(minHeight)
  const dark = useTheme()
  const varsKey = JSON.stringify(vars)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const srcDoc = useMemo(() => buildSrcDoc(html, vars), [html, varsKey, dark])

  useEffect(() => {
    const onMessage = async (e: MessageEvent) => {
      const frame = ref.current?.contentWindow
      if (!frame || e.source !== frame) return
      const m = e.data as {
        portal?: string; id?: number; h?: number; connection?: string; path?: string; params?: Record<string, unknown>
        to?: string; code?: string; lang?: string; source?: string; shared?: string
      }
      if (m?.portal === 'height' && typeof m.h === 'number') setHeight(Math.max(minHeight, Math.min(m.h, 20000)))
      // a link to a portal page: a reader goes there; an author keeps their place and gets a new tab
      if (m?.portal === 'open' && typeof m.to === 'string' && /^\/(?!\/)/.test(m.to)) {
        if (pageId) navigate(m.to)
        else window.open(m.to, '_blank', 'noopener')
      }
      if (typeof m?.id !== 'number') return
      const reply = (r: { ok: boolean; body?: unknown; error?: string }) => frame.postMessage({ portal: 'data', id: m.id, ...r }, '*')
      const answer = (work: () => unknown) =>
        Promise.resolve().then(work).then((body) => reply({ ok: true, body }), (err) => reply({ ok: false, error: (err as Error).message }))
      if (m.portal === 'highlight') void answer(() => highlight(String(m.code ?? ''), m.lang ? String(m.lang) : undefined).html)
      if (m.portal === 'diagram') void drawDiagram(String(m.source ?? '')).then((body) => reply({ ok: true, body }), (err) => reply({ ok: false, error: diagramError(err) }))
      if (m.portal === 'glossary') void answer(() => loadGlossary().then((terms) => terms.map(({ id, term, aliases, meaning, link }) => ({ id, term, aliases, meaning, link }))))
      if (m.portal === 'reference') void answer(() => api.reference(String(m.connection ?? '')))
      if (m.portal === 'shared') void answer(() => api.sharedBlock(String(m.shared ?? '')).then((s) => ({ name: s.name, html: sharedHtml(s.block) })))
      if (m.portal === 'get') {
        try {
          const params = Object.fromEntries(Object.entries(m.params ?? {}).map(([k, v]) => [k, String(v)]))
          const r = pageId
            ? await api.pageGet(pageId, m.connection ?? '', m.path ?? '', params, vars)
            : await api.invoke({ connectionId: m.connection ?? '', method: 'GET', path: m.path ?? '', params }, vars)
          reply(r.ok ? { ok: true, body: r.body } : { ok: false, error: r.error || `The API answered ${r.status}` })
        } catch (err) {
          reply({ ok: false, error: (err as Error).message })
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varsKey, minHeight, pageId, navigate])

  return (
    <iframe
      ref={ref}
      title={title || 'Embedded page'}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads"
      className="block w-full border-0"
      style={{ height, colorScheme: dark ? 'dark' : 'light' }}
    />
  )
}
