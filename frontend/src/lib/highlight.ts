import hljs from 'highlight.js/lib/core'
import type { LanguageFn } from 'highlight.js'
import bash from 'highlight.js/lib/languages/bash'
import csharp from 'highlight.js/lib/languages/csharp'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import go from 'highlight.js/lib/languages/go'
import graphql from 'highlight.js/lib/languages/graphql'
import http from 'highlight.js/lib/languages/http'
import ini from 'highlight.js/lib/languages/ini'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import markdown from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import rust from 'highlight.js/lib/languages/rust'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'

/** Rego, the language OPA policies are written in. highlight.js does not ship it. */
const rego: LanguageFn = (h) => ({
  name: 'Rego',
  keywords: {
    keyword: 'package import default as with some every in if contains else not',
    literal: 'true false null',
    built_in: 'input data count sum max min sprintf concat startswith endswith contains regex time json object array',
  },
  contains: [
    h.HASH_COMMENT_MODE,
    h.QUOTE_STRING_MODE,
    { className: 'string', begin: '`', end: '`' },
    h.C_NUMBER_MODE,
    { className: 'operator', begin: /:=|==|!=|<=|>=|=|<|>|\|/ },
    // a rule's name at the start of a line: allow, deny[msg], violation contains msg
    { className: 'title.function', begin: /^[a-z_][A-Za-z0-9_]*(?=\s*(\[|\{|:=|=|\(|contains\b|if\b))/, relevance: 0 },
  ],
})

/** The languages the portal colours, by the names authors write after the three backticks. */
export const LANGUAGES: Record<string, LanguageFn> = {
  bash, csharp, css, diff, dockerfile, go, graphql, http, ini, java, javascript, json, kotlin, markdown, python,
  rego, rust, sql, typescript, xml, yaml,
}

const ALIASES: Record<string, string> = {
  sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', js: 'javascript', jsx: 'javascript', ts: 'typescript',
  tsx: 'typescript', py: 'python', yml: 'yaml', html: 'xml', svg: 'xml', toml: 'ini', md: 'markdown', cs: 'csharp',
  golang: 'go', kt: 'kotlin', rs: 'rust', docker: 'dockerfile', gql: 'graphql', patch: 'diff', opa: 'rego',
}

for (const [name, fn] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, fn)

/** What an author can leave unnamed and still get coloured: the languages that are easy to tell apart. */
const GUESSABLE = ['bash', 'json', 'yaml', 'javascript', 'typescript', 'python', 'java', 'go', 'sql', 'xml', 'rego', 'dockerfile', 'diff']
const PLAIN = new Set(['', 'text', 'txt', 'plain', 'plaintext', 'none', 'output'])

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** The registered name for what an author wrote, or nothing when the portal does not know the language. */
export function languageOf(name?: string): string | undefined {
  const n = (name ?? '').trim().toLowerCase()
  if (LANGUAGES[n]) return n
  return ALIASES[n]
}

/**
 * Code as safe HTML with its words coloured. A named language is trusted; code with no name is
 * guessed, and left plain when the guess is weak, because wrong colours read worse than none.
 */
export function highlight(code: string, lang?: string): { html: string; language?: string } {
  const named = (lang ?? '').trim().toLowerCase()
  const language = languageOf(named)
  if (language) return { html: hljs.highlight(code, { language, ignoreIllegals: true }).value, language }
  if (named && !PLAIN.has(named)) return { html: escapeHtml(code) }
  if (PLAIN.has(named) && named !== '') return { html: escapeHtml(code) }
  if (code.trim().length < 12) return { html: escapeHtml(code) }
  const guess = hljs.highlightAuto(code, GUESSABLE)
  return guess.language && guess.relevance >= 6 ? { html: guess.value, language: guess.language } : { html: escapeHtml(code) }
}
