// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { describe as sumUp, dropImages, fromHtml, fromMarkdown, localImages, relink, replaceImages } from './importDoc'
import { isTypedTable, tableText } from './typedTable'

const MD = `---
title: "Workflow registry"
description: Which workflows exist and who runs them.
---

# Ignored because the front matter names the page

Workflows create infrastructure. See the [contract][c] and ![logo](./img/logo.png).

## Registry

| Name | Owner | Status |
| --- | --- | --- |
| provision-postgres | data-platform | active |
| provision-bucket | [storage](https://example.com/storage) | active |

> [!WARNING]
> Deprecated workflows stop accepting requests after 90 days.

### Versions

1. Bump the version
2. Publish

\`\`\`yaml
name: provision-postgres
\`\`\`

#### Deep heading

See [the sandbox guide](guides/sandbox.md#runs) and [the site](https://example.com).

[c]: https://example.com/contract
`

describe('fromMarkdown', () => {
  const page = fromMarkdown(MD, 'docs/workflow-registry.md')

  it('takes the title and summary from the front matter', () => {
    expect(page.title).toBe('Workflow registry')
    expect(page.summary).toBe('Which workflows exist and who runs them.')
  })

  it('makes a table a block of its own, titled by the heading above it', () => {
    const tables = page.blocks.filter(isTypedTable)
    expect(tables).toHaveLength(1)
    expect(tables[0].title).toBe('Registry')
    expect(tableText(tables[0])).toEqual({
      columns: ['Name', 'Owner', 'Status'],
      rows: [['provision-postgres', 'data-platform', 'active'], ['provision-bucket', '[storage](https://example.com/storage)', 'active']],
    })
    expect(tables[0].query).toBeUndefined()
  })

  it('turns an alert into a callout', () => {
    const callout = page.blocks.find((b) => b.type === 'callout')!
    expect(callout.options?.tone).toBe('warning')
    expect(callout.markdown).toBe('Deprecated workflows stop accepting requests after 90 days.')
  })

  it('keeps text as text, with headings the editor knows and reference links spelled out', () => {
    const text = page.blocks.filter((b) => b.type === 'prose').map((b) => b.markdown).join('\n\n')
    expect(text).toContain('See the [contract](https://example.com/contract)')
    expect(text).toContain('## Ignored because the front matter names the page')
    expect(text).toContain('### Versions')
    expect(text).toContain('### Deep heading')
    expect(text).toContain('1. Bump the version\n2. Publish')
    expect(text).toContain('```yaml\nname: provision-postgres\n```')
    expect(text).not.toMatch(/^#### /m)
  })

  it('finds the pictures that sat next to the file, and moves or drops them', () => {
    expect(localImages(page)).toEqual(['./img/logo.png'])
    const moved = structuredClone(page)
    replaceImages(moved, { './img/logo.png': '/v1/assets/abc' })
    expect(JSON.stringify(moved.blocks)).toContain('![logo](/v1/assets/abc)')
    expect(localImages(moved)).toEqual([])
    const dropped = structuredClone(page)
    dropImages(dropped, ['./img/logo.png'])
    expect(JSON.stringify(dropped.blocks)).toContain('*(picture: logo)*')
  })

  it('points links between imported documents at the new pages, and leaves the web alone', () => {
    const linked = structuredClone(page)
    relink(linked, (href) => (href === 'guides/sandbox.md' ? '/s/workflows/sandbox' : undefined))
    const text = JSON.stringify(linked.blocks)
    expect(text).toContain('[the sandbox guide](/s/workflows/sandbox#runs)')
    expect(text).toContain('[the site](https://example.com)')
  })

  it('titles a page from its first heading, then from its file name', () => {
    expect(fromMarkdown('# On-call rota\n\nWho to page.\n\nMore text.', 'x.md')).toMatchObject({ title: 'On-call rota', summary: 'Who to page.' })
    expect(fromMarkdown('Just a note.', 'notes/release_notes-2026.md').title).toBe('Release notes 2026')
  })

  it('sums a page up', () => {
    expect(sumUp(page)).toMatchObject({ tables: 1, callouts: 1, pictures: 1 })
  })
})

const WIKI = `
<p>Every request is checked against <strong>guardrail suites</strong>. Ask <a class="confluence-userlink user-mention" href="/wiki/people/1">Dana Lee</a>.</p>
<div class="confluence-information-macro confluence-information-macro-information"><span class="aui-icon"></span><div class="confluence-information-macro-body"><p>Updated by hand after each release.</p></div></div>
<div class="toc-macro"><ul><li><a href="#a">Suites we run</a></li></ul></div>
<h2 id="a">Suites we run</h2>
<div class="table-wrap"><table class="confluenceTable"><colgroup><col/><col/></colgroup><tbody>
<tr><th class="confluenceTh">Suite</th><th class="confluenceTh">Owner</th></tr>
<tr><td class="confluenceTd"><p>Baseline</p></td><td class="confluenceTd"><a href="https://example.com/team">guardrail-authors</a></td></tr>
<tr><td class="confluenceTd">PCI <img class="emoticon emoticon-tick" src="/wiki/tick.png" alt="(tick)"></td><td class="confluenceTd"><p>audit</p><p>guardrail-authors</p></td></tr>
</tbody></table></div>
<h3>How it works</h3>
<ol><li>You send a request.</li><li>Suites are picked:<ul><li>by type</li><li>by <em>environment</em></li></ul></li></ol>
<p><span class="confluence-embedded-file-wrapper"><img class="confluence-embedded-image" src="/v1/assets/abc123" alt="Flow"></span></p>
<div class="code panel pdl"><div class="codeContent panelContent pdl"><pre class="syntaxhighlighter-pre" data-syntaxhighlighter-params="brush: yaml; gutter: false">suite: edge
guardrails:
  - tls</pre></div></div>
<div class="confluence-information-macro confluence-information-macro-warning"><div class="confluence-information-macro-body"><p>Do not copy the PCI suite.</p></div></div>
<p>Status: <span class="status-macro aui-lozenge aui-lozenge-success">CURRENT</span></p>
<script>alert(1)</script>
`

describe('fromHtml', () => {
  const page = fromHtml(WIKI, 'https://wiki.example/pages/1', 'Guardrail suites')

  it('keeps the title it is given', () => {
    expect(page.title).toBe('Guardrail suites')
  })

  it('turns wiki panels into callouts and drops the table of contents and scripts', () => {
    const callouts = page.blocks.filter((b) => b.type === 'callout')
    expect(callouts.map((c) => [c.options?.tone, c.markdown])).toEqual([
      ['info', 'Updated by hand after each release.'],
      ['critical', 'Do not copy the PCI suite.'],
    ])
    expect(JSON.stringify(page.blocks)).not.toContain('alert(1)')
    expect(page.blocks.filter((b) => b.type === 'prose').map((b) => b.markdown).join('\n')).not.toContain('[Suites we run](#a)')
  })

  it('reads a wiki table into a typed table, one line per cell', () => {
    const t = page.blocks.find(isTypedTable)!
    expect(t.title).toBe('Suites we run')
    expect(tableText(t)).toEqual({
      columns: ['Suite', 'Owner'],
      rows: [['Baseline', '[guardrail-authors](https://example.com/team)'], ['PCI ✓', 'audit · guardrail-authors']],
    })
  })

  it('writes the rest as markdown', () => {
    const text = page.blocks.filter((b) => b.type === 'prose').map((b) => b.markdown).join('\n\n')
    expect(text).toContain('Every request is checked against **guardrail suites**. Ask @Dana Lee.')
    expect(text).toContain('## How it works')
    expect(text).toContain('1. You send a request.\n2. Suites are picked:\n    - by type\n    - by *environment*')
    expect(text).toContain('![Flow](/v1/assets/abc123)')
    expect(text).toContain('```yaml\nsuite: edge\nguardrails:\n  - tls\n```')
    expect(text).toContain('Status: **CURRENT**')
  })

  it('reads a whole exported page: its own title, its main content, no page furniture', () => {
    const doc = `<html><head><title>Platform : On-call rota</title></head><body>
      <div id="breadcrumb-section">Platform / Ops</div>
      <h1 id="title-heading"><span id="title-text"> Platform : On-call rota </span></h1>
      <div id="content"><div class="page-metadata">Created by someone</div>
      <div id="main-content" class="wiki-content group"><p>Who to page, and when.</p><p>Second paragraph with a <a href="other.html">link</a>.</p></div>
      <div class="pageSection group"><h2 id="attachments">Attachments:</h2></div></div>
      <div id="footer">Generated by a wiki</div></body></html>`
    const exported = fromHtml(doc, 'On-call-rota_123.html')
    expect(exported.title).toBe('On-call rota')
    expect(exported.summary).toBe('Who to page, and when.')
    expect(exported.blocks.map((b) => b.markdown)).toEqual(['Second paragraph with a [link](other.html).'])
  })
})
