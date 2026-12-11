import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { formatValue, getPath } from './data'
import { escapeHtml, highlight } from './highlight'

marked.setOptions({ gfm: true, breaks: false })

// Fenced code is coloured as it is rendered. A fence named "mermaid" is a diagram: it is marked
// here and drawn by whoever shows the page (see views/Diagram).
marked.use({
  renderer: {
    code({ text, lang }) {
      const name = (lang ?? '').trim().split(/\s+/)[0].toLowerCase()
      if (name === 'mermaid') return `<pre data-mermaid="1"><code>${escapeHtml(text)}</code></pre>\n`
      const { html, language } = highlight(text, name)
      return `<pre><code class="hljs${language ? ` language-${language}` : ''}">${html}</code></pre>\n`
    },
  },
})

// a link that opens a new tab never hands that tab a way back to this page
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node instanceof Element && node.hasAttribute('target')) node.setAttribute('rel', 'noopener noreferrer')
})

const TOKEN = /\{\{\s*(data|vars)\.([^}\s]+)\s*}}/g

/**
 * Markdown to safe HTML. {{data.path}} inserts a live value from the block's data and
 * {{vars.name}} a page variable; both are marked so readers can tell live words apart.
 */
export function renderMarkdown(md: string, data?: unknown, vars?: Record<string, string>): string {
  // Tokens become plain markers first, so they survive inside code spans and fences, then turn
  // into highlighted values once markdown has been rendered.
  const values: string[] = []
  const withMarkers = md.replace(TOKEN, (_, scope: string, path: string) => {
    const v = scope === 'data' ? getPath(data, path) : vars?.[path]
    values.push(
      v === undefined || v === null
        ? `<span class="live-token live-token-missing">${escapeHtml(path)}</span>`
        : `<span class="live-token">${escapeHtml(formatValue(v))}</span>`,
    )
    return `zzlivetoken${values.length - 1}zz`
  })
  const html = (marked.parse(withMarkers, { async: false }) as string).replace(/zzlivetoken(\d+)zz/g, (_, i) => values[Number(i)])
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}

/** One line of markdown (a link, bold, code) to safe HTML: what a typed table cell may hold. */
export function renderInline(md: string): string {
  return DOMPurify.sanitize(marked.parseInline(md, { async: false }) as string, { ADD_ATTR: ['target'] })
}

export function hasDataTokens(md: string | undefined): boolean {
  return !!md && /\{\{\s*data\./.test(md)
}
