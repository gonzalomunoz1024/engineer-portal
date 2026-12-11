// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { buildSrcDoc, htmlMeta, htmlTitle, sharedHtml } from './HtmlFrame'
import RUNTIME from './frameRuntime.js?raw'

describe('htmlTitle', () => {
  it('prefers <title>, then the first h1', () => {
    expect(htmlTitle('<html><head><title> Fleet  health </title></head><body><h1>Other</h1></body></html>')).toBe('Fleet health')
    expect(htmlTitle('<h1>Workflow <em>catalog</em></h1><p>x</p>')).toBe('Workflow catalog')
    expect(htmlTitle('<p>no title</p>')).toBe('')
  })
})

describe('htmlMeta', () => {
  it('reads the summary and the tags a page gives itself', () => {
    const html = `<head><META content='Workflows, #How-To, , workflows' name="keywords"><meta name="description" content="Every workflow,\n at a glance."></head>`
    expect(htmlMeta(html)).toEqual({ summary: 'Every workflow, at a glance.', tags: ['workflows', 'how-to'] })
    expect(htmlMeta('<p>nothing</p>')).toEqual({ summary: undefined, tags: [] })
  })
})

describe('sharedHtml', () => {
  it('draws a shared block in the frame’s own classes, with its words made safe', () => {
    expect(sharedHtml({ id: 'c', type: 'callout', markdown: '**Stuck?** Ask us.', options: { tone: 'warning' } })).toMatch(/^<div class="callout warn"><p><strong>Stuck\?<\/strong> Ask us\.<\/p>\s*<\/div>$/)
    expect(sharedHtml({ id: 't', type: 'table', options: { columns: [{ field: 'c1', label: 'Team' }], rows: [{ c1: '<img src=x onerror=1>' }] } }))
      .toBe('<table><thead><tr><th>Team</th></tr></thead><tbody><tr><td>&lt;img src=x onerror=1&gt;</td></tr></tbody></table>')
    expect(sharedHtml({ id: 'd', type: 'diagram', title: 'Flow', markdown: 'flowchart LR\n A --> B' })).toBe('<h3>Flow</h3><pre class="mermaid">flowchart LR\n A --&gt; B</pre>')
    expect(sharedHtml({ id: 'p', type: 'prose', markdown: 'Hi <script>alert(1)</script>' })).not.toContain('<script')
  })
})

describe('the page frame', () => {
  it('puts the reader’s values where the runtime expects them, whatever they hold', () => {
    const doc = buildSrcDoc('<p>hi</p>', { env: "$& </script> $'" })
    expect(doc).toContain('vars: {"env":"$& \\u003c/script> $\'"}')
    expect(doc).not.toContain('__VARS__')
    expect(doc).not.toContain('__THEME__')
    expect(doc.indexOf('<script>')).toBeLessThan(doc.indexOf('<p>hi</p>'))
  })

  /** The runtime itself, run in a page: the portal's answers are played by this test. */
  it('colours code, fills shared blocks, underlines glossary words and sends portal links to the portal', async () => {
    document.body.innerHTML = `
      <h2>OPA</h2>
      <p id="text">A guardrail is checked by OPA. Another guardrail follows.</p>
      <p data-no-terms>No guardrail here.</p>
      <pre><code class="language-rego">package x</code></pre>
      <pre class="mermaid">flowchart LR\n A --> B</pre>
      <div data-portal-shared="still-stuck"></div>
      <a id="in" href="/s/guardrails/build-suites">Build a suite</a>
      <a id="out" href="https://example.com">Elsewhere</a>`
    const asked: Record<string, unknown>[] = []
    const answers: Record<string, unknown> = {
      glossary: [{ id: 'g', term: 'Guardrail', aliases: [], meaning: 'A rule a request must pass.' }, { id: 'opa', term: 'OPA', aliases: [], meaning: 'The engine.' }],
      highlight: '<span class="hljs-keyword">package</span> x',
      diagram: '<svg id="drawn"></svg>',
      shared: { name: 'Still stuck?', html: '<div class="callout">Ask a guardrail expert.</div>' },
    }
    // in this test the page is its own parent, so what the runtime asks arrives here
    window.addEventListener('message', (e) => {
      const m = e.data as { portal?: string; id?: number }
      if (!m?.portal || m.portal === 'data') return
      asked.push(m)
      if (m.id && m.portal in answers) window.postMessage({ portal: 'data', id: m.id, ok: true, body: answers[m.portal] }, '*')
    })
    new Function(RUNTIME.replace('__VARS__', '{}').replace('__THEME__', '"light"'))()
    await new Promise((r) => setTimeout(r, 120))

    expect(document.querySelector('code')!.innerHTML).toBe('<span class="hljs-keyword">package</span> x')
    expect(document.querySelector('.diagram svg#drawn')).not.toBeNull()
    expect(document.querySelector('pre.mermaid')).toBeNull()
    expect(document.querySelector('[data-portal-shared]')!.textContent).toBe('Ask a guardrail expert.')
    // each word once, the first time the page uses it, and never in a heading or where the page said no
    const marks = [...document.querySelectorAll<HTMLElement>('.term')].map((x) => `${x.dataset.term}:${x.textContent}:${x.parentElement!.id}`)
    expect(marks).toEqual(['g:guardrail:text', 'opa:OPA:text'])

    // pointing at a word shows what it means
    document.querySelector<HTMLElement>('.term')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(document.querySelector('.term-card')!.textContent).toContain('A rule a request must pass.')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(document.querySelector('.term-card')).toBeNull()

    // a link to a portal page is handed to the portal; any other link is left to the browser
    const inside = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.getElementById('in')!.dispatchEvent(inside)
    const outside = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.getElementById('out')!.dispatchEvent(outside)
    await new Promise((r) => setTimeout(r, 30))
    expect(inside.defaultPrevented).toBe(true)
    expect(outside.defaultPrevented).toBe(false)
    expect(asked.filter((m) => m.portal === 'open')).toEqual([{ portal: 'open', to: '/s/guardrails/build-suites' }])
    expect(asked.find((m) => m.portal === 'highlight')).toMatchObject({ code: 'package x', lang: 'rego' })
  })
})
