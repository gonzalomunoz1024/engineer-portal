import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { formatValue, getPath } from './data'

marked.setOptions({ gfm: true, breaks: false })

const TOKEN = /\{\{\s*(data|vars)\.([^}\s]+)\s*}}/g

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/**
 * Markdown to safe HTML. {{data.path}} inserts a live value from the block's data and
 * {{vars.name}} a page variable; both are marked so readers can tell live words apart.
 */
export function renderMarkdown(md: string, data?: unknown, vars?: Record<string, string>): string {
  const withTokens = md.replace(TOKEN, (_, scope: string, path: string) => {
    const v = scope === 'data' ? getPath(data, path) : vars?.[path]
    if (v === undefined || v === null) return `<span class="live-token live-token-missing">${escapeHtml(path)}</span>`
    return `<span class="live-token">${escapeHtml(formatValue(v))}</span>`
  })
  const html = marked.parse(withTokens, { async: false }) as string
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}

export function hasDataTokens(md: string | undefined): boolean {
  return !!md && /\{\{\s*data\./.test(md)
}
