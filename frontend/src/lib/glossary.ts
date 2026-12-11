import type { Term } from '../types'
import { api } from './api'

let cache: Promise<Term[]> | undefined

/** The glossary, fetched once for the visit. A failed read is an empty glossary, never an error on a page. */
export function loadGlossary(): Promise<Term[]> {
  return (cache ??= api.glossary().catch(() => []))
}

/** After someone edits the glossary here, the next page reads it again. */
export function forgetGlossary() {
  cache = undefined
}
