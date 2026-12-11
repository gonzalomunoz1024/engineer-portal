import { marked, type Token, type Tokens } from 'marked'
import type { Block } from '../types'
import { isTypedTable, typedRows, typedTable } from './typedTable'

/**
 * Turns a document written somewhere else (Markdown, or HTML such as a Confluence page) into a
 * portal page: text stays text, a table becomes a table block of its own (so it can be made live
 * later), a note or warning panel becomes a callout. Nothing here talks to the network.
 */

export interface ImportedPage {
  /** the file or link it came from */
  source: string
  title: string
  summary?: string
  blocks: Block[]
}

const newId = () => Math.random().toString(36).slice(2, 10)

// ---- building a page ------------------------------------------------------------------------

class PageBuilder {
  blocks: Block[] = []
  private parts: string[] = []
  /** heading depths seen in the document, so the shallowest becomes a section and the rest sub-sections */
  constructor(private depths: number[]) {}

  text(md: string) {
    const t = md.replace(/\s+$/g, '').replace(/^\n+/, '')
    if (t.trim()) this.parts.push(t)
  }

  heading(depth: number, text: string) {
    const t = text.trim()
    if (!t) return
    const section = this.depths.length === 0 || depth <= this.depths[0]
    // a new section starts a new block, so sections can be dragged around on their own
    if (section) this.flush()
    this.parts.push(`${section ? '##' : '###'} ${t}`)
  }

  flush() {
    if (this.parts.length) this.blocks.push({ id: newId(), type: 'prose', markdown: this.parts.join('\n\n') })
    this.parts = []
  }

  table(headers: string[], rows: string[][]) {
    // a heading that sits right on top of a table is that table's title, and stays with it
    const last = this.parts[this.parts.length - 1]
    const title = last && /^#{2,3} /.test(last) && !last.includes('\n') ? this.parts.pop()!.replace(/^#{2,3} /, '') : undefined
    this.flush()
    this.blocks.push(typedTable(headers, rows, title))
  }

  callout(tone: 'info' | 'success' | 'warning' | 'critical', md: string) {
    if (!md.trim()) return
    this.flush()
    this.blocks.push({ id: newId(), type: 'callout', markdown: md.trim(), options: { tone } })
  }
}

/** A first paragraph that reads as one plain sentence makes a good summary line. */
function liftSummary(blocks: Block[]): string | undefined {
  const first = blocks[0]
  if (!first || first.type !== 'prose' || !first.markdown) return undefined
  const [lead, ...rest] = first.markdown.split('\n\n')
  if (lead.length > 180 || lead.includes('\n') || /[*`[\]<|]/.test(lead) || /^\s*(#|>|[-+]\s|\d+\.\s)/.test(lead)) return undefined
  // the page must still say something below its summary
  if (rest.length) first.markdown = rest.join('\n\n')
  else if (blocks.length > 1) blocks.shift()
  else return undefined
  return lead.trim()
}

function fileTitle(name: string): string {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Imported page'
}

// ---- Markdown -------------------------------------------------------------------------------

const ALERT: Record<string, 'info' | 'success' | 'warning' | 'critical'> = {
  note: 'info', info: 'info', important: 'info', tip: 'success', hint: 'success', success: 'success',
  warning: 'warning', attention: 'warning', caution: 'critical', danger: 'critical', error: 'critical',
}

export function fromMarkdown(text: string, source: string): ImportedPage {
  let md = text.replace(/\r\n?/g, '\n').replace(/^﻿/, '')
  const meta: Record<string, string> = {}
  const front = /^---\n([\s\S]*?)\n---\n?/.exec(md)
  if (front) {
    md = md.slice(front[0].length)
    for (const line of front[1].split('\n')) {
      const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
      if (m) meta[m[1].toLowerCase()] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2')
    }
  }

  const tokens = marked.lexer(md, { gfm: true })
  const refs = tokens.links ?? {}
  const withRefs = (raw: string) =>
    raw.replace(/\[([^\]]+)]\[([^\]]*)]/g, (all, label: string, ref: string) => {
      const hit = refs[(ref || label).toLowerCase()]
      return hit ? `[${label}](${hit.href})` : all
    })

  let title = meta.title ?? ''
  const body: Token[] = []
  for (const t of tokens) {
    if (!title && t.type === 'heading' && t.depth === 1) {
      title = plain((t as Tokens.Heading).text)
      continue
    }
    body.push(t)
  }
  const depths = [...new Set(body.filter((t) => t.type === 'heading').map((t) => (t as Tokens.Heading).depth))].sort()
  const page = new PageBuilder(depths)

  for (const t of body) {
    switch (t.type) {
      case 'space':
      case 'def':
        break
      case 'heading':
        page.heading(t.depth, withRefs((t as Tokens.Heading).text))
        break
      case 'table': {
        const tbl = t as Tokens.Table
        page.table(tbl.header.map((h) => withRefs(h.text)), tbl.rows.map((r) => r.map((c) => withRefs(c.text))))
        break
      }
      case 'blockquote': {
        const inner = (t as Tokens.Blockquote).text.trim()
        const alert = /^\[!(\w+)]\s*\n?/.exec(inner) ?? /^\*\*(\w+)[:.!]?\*\*[:.]?\s*/.exec(inner)
        const tone = alert && ALERT[alert[1].toLowerCase()]
        if (tone) page.callout(tone, withRefs(inner.slice(alert![0].length)))
        else page.text(withRefs(t.raw))
        break
      }
      case 'html': {
        const raw = t.raw.trim()
        if (!raw || /^<!--[\s\S]*-->$/.test(raw)) break
        if (typeof DOMParser === 'undefined') page.text(raw)
        else walk(new DOMParser().parseFromString(raw, 'text/html').body, page)
        break
      }
      default:
        page.text(withRefs(t.raw))
    }
  }
  page.flush()
  const blocks = page.blocks
  const summary = meta.description || meta.summary || liftSummary(blocks)
  return { source, title: title || fileTitle(source), summary, blocks }
}

/** Heading text without its markdown marks. */
function plain(md: string): string {
  return md.replace(/!?\[([^\]]*)]\([^)]*\)/g, '$1').replace(/[*_`~]/g, '').trim()
}

// ---- HTML -----------------------------------------------------------------------------------

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'NAV', 'FORM', 'BUTTON', 'SVG', 'HEAD', 'LINK', 'META', 'COLGROUP'])
const EMOTICON: Record<string, string> = { tick: '✓', cross: '✗', error: '✗', warning: '⚠', information: 'ℹ', 'thumbs-up': '👍', 'thumbs-down': '👎', smile: '🙂', 'light-on': '💡', star: '★' }

/**
 * @param html  a whole HTML document or just a page body
 * @param title a title already known (an API that names the page), else it is read from the document
 */
export function fromHtml(html: string, source: string, title?: string): ImportedPage {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const root = doc.querySelector('#main-content') ?? doc.querySelector('main') ?? doc.querySelector('article') ?? doc.querySelector('[role="main"]') ?? doc.body
  // a wiki export ends with page furniture: attachments, comments, the footer
  root.querySelectorAll('.pageSection, #footer, #comments-section, .page-metadata, .breadcrumbs, #breadcrumb-section').forEach((e) => e.remove())

  let name = title?.trim() ?? ''
  if (!name) {
    const own = doc.querySelector('#title-text')?.textContent ?? ''
    name = own.includes(' : ') ? own.slice(own.indexOf(' : ') + 3) : own
  }
  const h1 = root.querySelector('h1')
  if (!name.trim() && h1) name = h1.textContent ?? ''
  // the page's own heading repeats its title: keep one of them
  if (h1 && same(h1.textContent, name)) h1.remove()
  if (!name.trim()) name = doc.title

  const depths = [...new Set([...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1])))].sort()
  const page = new PageBuilder(depths)
  walk(root, page)
  page.flush()
  const blocks = page.blocks
  const summary = liftSummary(blocks)
  return { source, title: clean(name) || fileTitle(source), summary, blocks }
}

const same = (a: string | null | undefined, b: string | null | undefined) => clean(a ?? '').toLowerCase() === clean(b ?? '').toLowerCase()
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const has = (el: Element, ...names: string[]) => names.some((n) => el.classList.contains(n))

/** Walks block-level content into the page. Loose text and inline elements gather into paragraphs. */
function walk(parent: Element, page: PageBuilder) {
  let run: Node[] = []
  const endRun = () => {
    const md = run.map(inline).join('').trim()
    if (md) page.text(md)
    run = []
  }
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === 3) {
      run.push(node)
      continue
    }
    if (node.nodeType !== 1) continue
    const el = node as Element
    const tag = el.tagName.toUpperCase()
    if (SKIP.has(tag)) continue
    if (!isBlock(el)) {
      run.push(el)
      continue
    }
    endRun()
    block(el, tag, page)
  }
  endRun()
}

const BLOCKS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'DL', 'PRE',
  'BLOCKQUOTE', 'TABLE', 'HR', 'FIGURE', 'FIGCAPTION', 'DETAILS', 'BODY', 'CENTER', 'ADDRESS', 'FIELDSET'])

function isBlock(el: Element): boolean {
  const tag = el.tagName.toUpperCase()
  if (BLOCKS.has(tag)) return true
  // a span or link that wraps block content (wikis do this around tables and images) is a container
  return tag !== 'IMG' && tag !== 'BR' && !!el.querySelector('table, pre, ul, ol, p, h1, h2, h3, h4, h5, h6, blockquote')
}

function block(el: Element, tag: string, page: PageBuilder) {
  if (/^H[1-6]$/.test(tag)) return page.heading(Number(tag[1]), inlineOf(el))
  if (tag === 'P' || tag === 'FIGCAPTION' || tag === 'ADDRESS') return page.text(inlineOf(el))
  if (tag === 'UL' || tag === 'OL') return page.text(list(el, 0))
  if (tag === 'PRE') return page.text(fence(el))
  if (tag === 'HR') return page.text('---')
  if (tag === 'BLOCKQUOTE') return page.text(quote(el))
  if (tag === 'TABLE') return table(el, page)
  if (tag === 'DL') {
    for (const c of Array.from(el.children)) page.text(c.tagName === 'DT' ? `**${inlineOf(c)}**` : inlineOf(c))
    return
  }
  if (tag === 'DETAILS') {
    const summary = el.querySelector(':scope > summary')
    if (summary) {
      page.text(`**${inlineOf(summary)}**`)
      summary.remove()
    }
    return walk(el, page)
  }

  // ---- what wikis and doc sites wrap things in ----
  if (has(el, 'toc-macro', 'toc', 'table-of-contents', 'recently-updated', 'plugin_pagetree')) return
  if (has(el, 'confluence-information-macro', 'markdown-alert', 'admonition', 'aui-message')) {
    const tone = panelTone(el.className.toLowerCase())
    const body = el.querySelector('.confluence-information-macro-body') ?? el
    const heading = el.querySelector(':scope > .title, :scope > .markdown-alert-title, :scope > .admonition-title')
    const title = heading ? clean(heading.textContent ?? '') : ''
    heading?.remove()
    const inner = new PageBuilder([])
    walk(body, inner)
    inner.flush()
    const md = inner.blocks.map((b) => b.markdown ?? '').filter(Boolean).join('\n\n')
    return page.callout(tone, title && !/^(note|tip|warning|info|important|caution)$/i.test(title) ? `**${title}**\n\n${md}` : md)
  }
  if (has(el, 'code') && el.querySelector('pre')) return page.text(fence(el.querySelector('pre')!))
  if (has(el, 'expand-container')) {
    const label = el.querySelector('.expand-control-text')
    if (label) page.text(`**${clean(label.textContent ?? '')}**`)
    const content = el.querySelector('.expand-content')
    return content ? walk(content, page) : undefined
  }
  if (has(el, 'panel') && el.querySelector(':scope > .panelContent')) {
    const head = el.querySelector(':scope > .panelHeader')
    if (head) page.text(`**${clean(head.textContent ?? '')}**`)
    return walk(el.querySelector(':scope > .panelContent')!, page)
  }
  walk(el, page)
}

/**
 * Confluence has four panels (info, tip, note, warning) and its red one is called "warning";
 * GitHub and doc sites call their red one caution or danger and their amber one warning.
 */
function panelTone(cls: string): 'info' | 'success' | 'warning' | 'critical' {
  if (/confluence-information-macro-warning|caution|danger|error/.test(cls)) return 'critical'
  if (/confluence-information-macro-note|warning|attention/.test(cls)) return 'warning'
  if (/tip|success|hint/.test(cls)) return 'success'
  return 'info'
}

function table(el: Element, page: PageBuilder) {
  const rows = Array.from(el.querySelectorAll('tr')).filter((tr) => tr.closest('table') === el)
  const cells = rows.map((tr) => Array.from(tr.children).filter((c) => /^T[HD]$/i.test(c.tagName)))
  const width = Math.max(0, ...cells.map((r) => r.length))
  // one column is layout, not data: its content goes into the page as it is
  if (width < 2) {
    cells.flat().forEach((c) => walk(c, page))
    return
  }
  const text = cells.map((r) => r.map((c) => cellText(c)))
  const headed = cells[0]?.every((c) => c.tagName.toUpperCase() === 'TH') || !!el.querySelector('thead')
  const headers = headed || text.length > 1 ? text[0] : Array.from({ length: width }, () => '')
  page.table(headers, headed || text.length > 1 ? text.slice(1) : text)
}

/** A cell is one line: paragraphs and line breaks inside it are joined. */
function cellText(cell: Element): string {
  const parts: string[] = []
  const gather = (n: Element) => {
    let run = ''
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 1 && ['P', 'DIV', 'UL', 'OL', 'LI'].includes((c as Element).tagName.toUpperCase())) {
        if (run.trim()) parts.push(run.trim())
        run = ''
        gather(c as Element)
      } else run += inline(c)
    }
    if (run.trim()) parts.push(run.trim())
  }
  gather(cell)
  return parts.join(' · ').replace(/\s*\n\s*/g, ' ').trim()
}

function fence(pre: Element): string {
  const code = pre.querySelector('code') ?? pre
  const hint = `${code.className} ${pre.className} ${pre.getAttribute('data-syntaxhighlighter-params') ?? ''} ${pre.getAttribute('data-language') ?? ''}`
  const lang = /(?:language-|lang-|brush:\s*)([\w+#-]+)/.exec(hint)?.[1] ?? pre.getAttribute('data-language') ?? ''
  const text = (code.textContent ?? '').replace(/\n+$/, '')
  const ticks = text.includes('```') ? '````' : '```'
  return `${ticks}${/^(plain|text|none)$/i.test(lang) ? '' : lang.toLowerCase()}\n${text}\n${ticks}`
}

function quote(el: Element): string {
  const inner = new PageBuilder([])
  walk(el, inner)
  inner.flush()
  return inner.blocks.map((b) => b.markdown ?? '').join('\n\n').split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')
}

function list(el: Element, depth: number): string {
  const ordered = el.tagName.toUpperCase() === 'OL'
  const lines: string[] = []
  let n = Number(el.getAttribute('start') ?? 1) || 1
  for (const li of Array.from(el.children)) {
    if (li.tagName.toUpperCase() !== 'LI') continue
    const nested: string[] = []
    let text = ''
    for (const c of Array.from(li.childNodes)) {
      const tag = c.nodeType === 1 ? (c as Element).tagName.toUpperCase() : ''
      if (tag === 'UL' || tag === 'OL') nested.push(list(c as Element, depth + 1))
      else if (tag === 'PRE') nested.push(fence(c as Element).split('\n').map((l) => '    '.repeat(depth + 1) + l).join('\n'))
      else if (tag === 'P' || tag === 'DIV') text += (text.trim() ? ' ' : '') + inlineOf(c as Element)
      else text += inline(c)
    }
    const task = li.querySelector(':scope > input[type="checkbox"]') as HTMLInputElement | null
    const mark = ordered ? `${n++}.` : '-'
    lines.push(`${'    '.repeat(depth)}${mark} ${task ? (task.checked ? '[x] ' : '[ ] ') : ''}${clean(text)}`)
    lines.push(...nested)
  }
  return lines.join('\n')
}

const inlineOf = (el: Element) => clean(Array.from(el.childNodes).map(inline).join(''))

/** Inline content as markdown. Unknown elements pass their text through. */
function inline(node: Node): string {
  if (node.nodeType === 3) return (node.textContent ?? '').replace(/\s+/g, ' ').replace(/([<*])/g, '\\$1')
  if (node.nodeType !== 1) return ''
  const el = node as Element
  const tag = el.tagName.toUpperCase()
  if (SKIP.has(tag)) return ''
  const inner = () => Array.from(el.childNodes).map(inline).join('')
  const wrap = (mark: string) => {
    const t = inner()
    const core = t.trim()
    return core ? `${t.startsWith(' ') ? ' ' : ''}${mark}${core}${mark}${t.endsWith(' ') ? ' ' : ''}` : ''
  }
  switch (tag) {
    case 'BR':
      return '\n'
    case 'STRONG':
    case 'B':
      return wrap('**')
    case 'EM':
    case 'I':
      return wrap('*')
    case 'DEL':
    case 'S':
    case 'STRIKE':
      return wrap('~~')
    case 'CODE':
    case 'KBD':
    case 'TT':
    case 'SAMP': {
      const t = (el.textContent ?? '').trim()
      return t ? `\`${t}\`` : ''
    }
    case 'A': {
      const href = el.getAttribute('href') ?? ''
      const t = inner().trim()
      // a person's name in a wiki links to their profile there: the name is what matters
      if (has(el, 'confluence-userlink', 'user-mention')) return t ? `@${t.replace(/^@/, '')}` : ''
      if (!t) return ''
      return href && !href.startsWith('#') && !/^javascript:/i.test(href) ? `[${t}](${href.replace(/\s/g, '%20').replace(/\)/g, '%29')})` : t
    }
    case 'IMG': {
      const src = el.getAttribute('src') ?? ''
      const alt = clean(el.getAttribute('alt') ?? '')
      if (has(el, 'emoticon')) return EMOTICON[alt.replace(/[()]/g, '')] ?? EMOTICON[(/emoticon-([\w-]+)/.exec(el.className) ?? [])[1] ?? ''] ?? ''
      return src ? `![${alt.replace(/[[\]]/g, '')}](${src.replace(/\s/g, '%20').replace(/\)/g, '%29')})` : ''
    }
    case 'SPAN':
      if (has(el, 'status-macro', 'aui-lozenge')) return wrap('**')
      return inner()
    default:
      return inner()
  }
}

// ---- after the conversion -------------------------------------------------------------------

const IMAGE = /!\[([^\]]*)]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const LINK = /(?<!!)\[([^\]]+)]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

function eachText(page: ImportedPage, f: (md: string) => string) {
  for (const b of page.blocks) {
    if (b.markdown) b.markdown = f(b.markdown)
    if (isTypedTable(b))
      b.options = { ...b.options, rows: typedRows(b).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, f(v)]))) }
  }
}

/** Addresses of pictures that are not on the web or in the portal: files that sat next to the document. */
export function localImages(page: ImportedPage): string[] {
  const out = new Set<string>()
  eachText(page, (md) => {
    for (const m of md.matchAll(IMAGE)) if (!/^(https?:)?\/\//i.test(m[2]) && !m[2].startsWith('/v1/assets/')) out.add(m[2])
    return md
  })
  return [...out]
}

/** Points pictures at their new home. Addresses left out of the map stay as they are. */
export function replaceImages(page: ImportedPage, moved: Record<string, string>) {
  eachText(page, (md) => md.replace(IMAGE, (all, alt: string, src: string) => (moved[src] ? `![${alt}](${moved[src]})` : all)))
}

/** Drops pictures that could not be brought along, leaving their description where they stood. */
export function dropImages(page: ImportedPage, missing: string[]) {
  const gone = new Set(missing)
  eachText(page, (md) => md.replace(IMAGE, (all, alt: string, src: string) => (gone.has(src) ? (alt ? `*(picture: ${alt})*` : '') : all)))
}

/** Rewrites links between documents brought in together, so they point at the new pages. */
export function relink(page: ImportedPage, pageFor: (href: string) => string | undefined) {
  eachText(page, (md) => md.replace(LINK, (all, text: string, href: string) => {
    if (/^([a-z]+:|#|\/)/i.test(href)) return all
    const [path, anchor] = href.split('#')
    const to = pageFor(decodeURIComponent(path))
    return to ? `[${text}](${to}${anchor ? `#${anchor}` : ''})` : all
  }))
}

/** What a page holds, for the line that sums it up before it is created. */
export function describe(page: ImportedPage): { sections: number; tables: number; pictures: number; callouts: number } {
  let pictures = 0
  eachText(page, (md) => {
    pictures += [...md.matchAll(IMAGE)].length
    return md
  })
  return {
    sections: page.blocks.filter((b) => b.type === 'prose').length,
    tables: page.blocks.filter(isTypedTable).length,
    callouts: page.blocks.filter((b) => b.type === 'callout').length,
    pictures,
  }
}
