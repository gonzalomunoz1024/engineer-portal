import type { Term } from '../types'

/** Finds the glossary's words in running text. */
export interface TermMatcher {
  regex: RegExp | null
  /** names matched whatever their case, by lower case */
  loose: Map<string, Term>
  /** names written in capitals (OPA, SLO) match only as written, so "it" is never "IT" */
  exact: Map<string, Term>
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const isAcronym = (s: string) => /^[\p{Lu}\p{N}]{2,6}$/u.test(s)

export function termMatcher(terms: Term[]): TermMatcher {
  const loose = new Map<string, Term>()
  const exact = new Map<string, Term>()
  const names: string[] = []
  for (const t of terms) {
    for (const raw of [t.term, ...(t.aliases ?? [])]) {
      const name = raw.trim()
      if (!name) continue
      if (isAcronym(name)) {
        if (!exact.has(name)) exact.set(name, t)
      } else if (!loose.has(name.toLowerCase())) loose.set(name.toLowerCase(), t)
      names.push(name)
    }
  }
  if (names.length === 0) return { regex: null, loose, exact }
  // the longest name first, so "resource type" wins over "resource"
  const alternatives = [...new Set(names)].sort((a, b) => b.length - a.length).map((n) => escapeRegex(n).replace(/\s+/g, '\\s+'))
  const regex = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}_])`, 'giu')
  return { regex, loose, exact }
}

export interface TermHit {
  index: number
  length: number
  term: Term
}

/** The first glossary word in the text at or after `from` that `wanted` accepts. */
export function findTerm(text: string, m: TermMatcher, wanted: (t: Term) => boolean = () => true, from = 0): TermHit | undefined {
  if (!m.regex) return undefined
  m.regex.lastIndex = from
  for (let hit = m.regex.exec(text); hit; hit = m.regex.exec(text)) {
    const word = hit[0]
    const term = m.exact.get(word) ?? m.loose.get(word.toLowerCase().replace(/\s+/g, ' '))
    if (term && wanted(term)) return { index: hit.index, length: word.length, term }
    m.regex.lastIndex = hit.index + 1
  }
  return undefined
}

/** Where a term is never underlined: links, code, headings, controls, and words that are live values. */
const SKIP = 'a, code, pre, h1, h2, h3, button, input, textarea, [data-term], .live-token, [data-diagram]'

/**
 * Underlines each glossary word the first time a page uses it. `claimed` remembers which element
 * holds a term's one underline, so later blocks leave that word alone.
 */
export function markTerms(root: HTMLElement, m: TermMatcher, claimed: Map<string, Element>): number {
  if (!m.regex) return 0
  // drawn again after the block's HTML was replaced: what this element held is free to be found afresh
  for (const [id, el] of claimed) if (el === root && !root.querySelector(`[data-term="${CSS.escape(id)}"]`)) claimed.delete(id)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  const texts: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text)
  let made = 0
  for (let node of texts) {
    for (let hit = findTerm(node.data, m, (t) => !claimed.has(t.id)); hit; hit = findTerm(node.data, m, (t) => !claimed.has(t.id))) {
      const word = node.splitText(hit.index)
      const rest = word.splitText(hit.length)
      const mark = document.createElement('span')
      mark.className = 'term'
      mark.dataset.term = hit.term.id
      mark.tabIndex = 0
      mark.setAttribute('role', 'button')
      mark.setAttribute('aria-label', `${word.data}: what it means`)
      word.replaceWith(mark)
      mark.append(word)
      claimed.set(hit.term.id, root)
      made++
      node = rest
    }
  }
  return made
}
