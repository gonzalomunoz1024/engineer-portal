// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Term } from '../types'
import { highlight } from './highlight'
import { findTerm, markTerms, termMatcher } from './terms'

const term = (id: string, name: string, aliases: string[] = []): Term => ({ id, term: name, aliases, meaning: `What ${name} means` })
const TERMS = [term('rt', 'Resource type'), term('res', 'Resource'), term('opa', 'OPA', ['Open Policy Agent']), term('it', 'IT')]

describe('finding glossary words', () => {
  const m = termMatcher(TERMS)
  it('prefers the longest name and ignores case for ordinary words', () => {
    expect(findTerm('Pick a resource  type first', m)?.term.id).toBe('rt')
    expect(findTerm('Every RESOURCE has an owner', m)?.term.id).toBe('res')
  })
  it('matches an acronym only as written, and never inside a word', () => {
    expect(findTerm('Ask it nicely', m)).toBeUndefined()
    expect(findTerm('Ask IT nicely', m)?.term.id).toBe('it')
    expect(findTerm('The topaz and the resources', m)).toBeUndefined()
    expect(findTerm('Policies run in open policy agent', m)?.term.id).toBe('opa')
  })
})

describe('underlining glossary words', () => {
  it('marks each word once per page and leaves links, code and headings alone', () => {
    document.body.innerHTML = `
      <div id="one"><h2>OPA basics</h2><p>OPA decides. <a href="#">OPA docs</a> and <code>OPA</code>. OPA again.</p></div>
      <div id="two"><p>OPA once more, and a resource type.</p></div>`
    const claimed = new Map<string, Element>()
    const m = termMatcher(TERMS)
    expect(markTerms(document.getElementById('one')!, m, claimed)).toBe(1)
    expect(markTerms(document.getElementById('two')!, m, claimed)).toBe(1)
    const marks = [...document.querySelectorAll<HTMLElement>('[data-term]')]
    expect(marks.map((x) => `${x.dataset.term}:${x.textContent}`)).toEqual(['opa:OPA', 'rt:resource type'])
    expect(marks[0].closest('p')?.textContent).toBe('OPA decides. OPA docs and OPA. OPA again.')
    expect(marks[0].getAttribute('role')).toBe('button')
  })
})

describe('coloured code', () => {
  it('colours a named language and never lets markup through', () => {
    const rego = highlight('package guardrails\n\ndeny contains msg if { msg := "<b>no</b>" }', 'rego')
    expect(rego.language).toBe('rego')
    expect(rego.html).toContain('hljs-keyword')
    expect(rego.html).not.toContain('<b>')
    expect(highlight('SELECT 1', 'sh').language).toBe('bash')
  })
  it('leaves code plain when it cannot tell what it is', () => {
    expect(highlight('<i>x</i>', 'klingon')).toEqual({ html: '&lt;i&gt;x&lt;/i&gt;' })
    expect(highlight('a < b', '')).toEqual({ html: 'a &lt; b' })
    expect(highlight('total 42\ndrwxr-xr-x  2 me', 'output').language).toBeUndefined()
  })
})
