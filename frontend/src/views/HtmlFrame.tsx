import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'

/**
 * HTML pages and widgets, usually built by someone's AI agent from the portal skill
 * (GET /v1/agent/skill). They run in a sandboxed frame: scripts run, but the frame has no access
 * to the portal's cookies, storage or DOM. The only way out is the `portal.get` bridge below,
 * which runs GET requests through the portal's invoke proxy, so secrets never reach the page.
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
html,body{margin:0;padding:0;background:transparent;color:var(--text);font:16px/1.6 var(--font);-webkit-font-smoothing:antialiased}
body{padding:2px 2px 4px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;font-weight:600;margin:0 0 .5em}
h2{font-size:22px;line-height:1.25;letter-spacing:-.01em;font-weight:600;margin:1.6em 0 .5em}
h3{font-size:17px;line-height:1.3;font-weight:600;margin:1.4em 0 .4em}
body>:first-child,body>:first-child>:first-child{margin-top:0}
p{margin:0 0 1em}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
ul,ol{padding-left:1.3em;margin:0 0 1em}li{margin:.3em 0}
hr{border:0;border-top:1px solid var(--line-light);margin:2em 0}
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
`

/** Runs inside the frame. Kept dependency-free and small; it is part of every HTML block. */
const RUNTIME = `(function(){
var n=0,wait={};
window.portal={vars:__VARS__,theme:__THEME__,get:function(connection,path,params){
  return new Promise(function(ok,fail){var id=++n;wait[id]=[ok,fail];
    parent.postMessage({portal:'get',id:id,connection:String(connection),path:String(path||''),params:params||{}},'*')})}};
addEventListener('message',function(e){var m=e.data;
  if(m&&m.portal==='snapshot'){var d=document.documentElement.cloneNode(true);[].forEach.call(d.querySelectorAll('script'),function(s){s.remove()});
    parent.postMessage({portal:'snapshot',html:'<!doctype html>'+d.outerHTML},'*');return}
  if(!m||m.portal!=='data'||!wait[m.id])return;
  var w=wait[m.id];delete wait[m.id];m.ok?w[0](m.body):w[1](new Error(m.error||'The request failed'))});
var last=0;function size(){var h=Math.ceil(document.documentElement.getBoundingClientRect().height);if(h!==last){last=h;parent.postMessage({portal:'height',h:h},'*')}}
addEventListener('load',size);if(window.ResizeObserver)new ResizeObserver(size).observe(document.documentElement);setTimeout(size,50);
})();`

export function tokenCss(): string {
  const cs = getComputedStyle(document.documentElement)
  const lines = Object.entries(TOKENS).map(([short, token]) => {
    const v = cs.getPropertyValue(token).trim() || FALLBACK[short] || ''
    return `${short}:${v};`
  })
  return `:root{${lines.join('')}color-scheme:${isDark() ? 'dark' : 'light'}}`
}

const isDark = () => document.documentElement.classList.contains('dark')

/** The full document for the frame: tokens, base styles and the runtime, then the author's HTML. */
export function buildSrcDoc(html: string, vars: Record<string, string>, opts: { runtime?: string } = {}): string {
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')
  const runtime = (opts.runtime ?? RUNTIME).replace('__VARS__', json(vars)).replace('__THEME__', json(isDark() ? 'dark' : 'light'))
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank">` +
    `<style id="portal-tokens">${tokenCss()}${BASE_CSS}</style><script>${runtime}</script>`
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + head)
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${head}</head>`)
  return `<!doctype html><html><head>${head}</head><body>${html}</body></html>`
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
  const [height, setHeight] = useState(minHeight)
  const dark = useTheme()
  const varsKey = JSON.stringify(vars)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const srcDoc = useMemo(() => buildSrcDoc(html, vars), [html, varsKey, dark])

  useEffect(() => {
    const onMessage = async (e: MessageEvent) => {
      const frame = ref.current?.contentWindow
      if (!frame || e.source !== frame) return
      const m = e.data as { portal?: string; id?: number; h?: number; connection?: string; path?: string; params?: Record<string, unknown> }
      if (m?.portal === 'height' && typeof m.h === 'number') setHeight(Math.max(minHeight, Math.min(m.h, 20000)))
      if (m?.portal === 'get' && typeof m.id === 'number') {
        const reply = (r: { ok: boolean; body?: unknown; error?: string }) => frame.postMessage({ portal: 'data', id: m.id, ...r }, '*')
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
  }, [varsKey, minHeight, pageId])

  return (
    <iframe
      ref={ref}
      title={title || 'Embedded page'}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
      className="block w-full border-0"
      style={{ height, colorScheme: dark ? 'dark' : 'light' }}
    />
  )
}
