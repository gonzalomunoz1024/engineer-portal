import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useConfirm } from '../components/Confirm'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { forgetGlossary } from '../lib/glossary'
import type { Term } from '../types'

const MAX_MEANING = 400
type Draft = { id?: string; term: string; aliases: string; meaning: string; link: string }
const blank: Draft = { term: '', aliases: '', meaning: '', link: '' }

/**
 * The words the organisation uses, and what they mean. A term added here is explained on every
 * page that uses it, the first time the page does.
 */
export function Glossary() {
  const [terms, setTerms] = useState<Term[] | null>(null)
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<Draft | null>(null)
  const location = useLocation()
  const target = decodeURIComponent(location.hash.slice(1))
  const toast = useToast()
  const confirm = useConfirm()

  const load = () => api.glossary().then(setTerms).catch(() => setTerms([]))
  useEffect(() => {
    document.title = 'Glossary · Engineering Portal'
    void load()
  }, [])

  // a link from a page's definition card lands on its term
  useEffect(() => {
    if (terms && target) document.getElementById(`term-${target}`)?.scrollIntoView({ block: 'center' })
  }, [terms, target])

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const shown = (terms ?? []).filter((t) => !q || `${t.term} ${t.aliases.join(' ')} ${t.meaning}`.toLowerCase().includes(q))
    const byLetter = new Map<string, Term[]>()
    for (const t of shown) {
      const letter = /[a-z]/i.test(t.term[0] ?? '') ? t.term[0].toUpperCase() : '#'
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), t])
    }
    return [...byLetter.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [terms, filter])

  const remove = async (t: Term) => {
    if (!(await confirm({ title: `Remove “${t.term}” from the glossary?`, message: 'Pages stop explaining this word. The pages themselves do not change.', action: 'Remove' }))) return
    await api.deleteTerm(t.id)
    forgetGlossary()
    await load()
    toast({ text: `${t.term} is out of the glossary`, tone: 'ok' })
  }

  const saved = async (t: Term, isNew: boolean) => {
    setEditing(null)
    forgetGlossary()
    await load()
    toast({ text: isNew ? `${t.term} is in the glossary. Pages that use the word now explain it.` : `${t.term} is updated`, tone: 'ok' })
  }

  return (
    <main className="animate-fade-in mx-auto max-w-[760px] px-5 pt-10 pb-24 sm:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">Glossary</h1>
          <p className="mt-3 max-w-xl text-title3 leading-snug text-secondary">The words we use, and what they mean. Each one is explained on any page that uses it.</p>
        </div>
        {!editing && (
          <button onClick={() => setEditing(blank)} className="btn btn-primary" data-new-term>
            <Icon name="plus" size={14} /> Add a term
          </button>
        )}
      </div>

      {editing && !editing.id && <TermForm draft={editing} onCancel={() => setEditing(null)} onSaved={(t) => saved(t, true)} />}

      {terms && terms.length > 6 && (
        <label className="mt-8 flex items-center gap-2 rounded-full border border-stroke-light bg-surface-secondary px-3.5 py-2 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-tint">
          <Icon name="search" size={15} className="text-tertiary" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Find one of ${terms.length} terms`} aria-label="Find a term"
            className="no-focus-ring min-w-0 flex-1 bg-transparent text-footnote outline-none placeholder:text-tertiary" />
        </label>
      )}

      {terms === null && <div className="mt-10 space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>}
      {terms?.length === 0 && !editing && (
        <div className="mt-12 rounded-2xl border border-dashed border-stroke px-6 py-10 text-center">
          <div className="text-[17px] font-semibold">No terms yet</div>
          <p className="mx-auto mt-1 max-w-sm text-footnote text-secondary">Add the words a new joiner would have to ask about. Pages will explain them wherever they are used.</p>
        </div>
      )}
      {terms && terms.length > 0 && groups.length === 0 && <p className="mt-10 text-footnote text-tertiary">No term matches “{filter}”.</p>}

      <div className="mt-8 space-y-10">
        {groups.map(([letter, items]) => (
          <section key={letter}>
            <div className="mb-2 text-caption font-semibold text-tertiary">{letter}</div>
            <div className="divide-y divide-stroke-light border-y border-stroke-light">
              {items.map((t) =>
                editing?.id === t.id ? (
                  <div key={t.id} className="py-2">
                    <TermForm draft={editing} onCancel={() => setEditing(null)} onSaved={(x) => saved(x, false)} />
                  </div>
                ) : (
                  <div key={t.id} id={`term-${t.id}`} data-glossary-term={t.term}
                    className={cx('group -mx-3 flex gap-4 rounded-lg px-3 py-4 transition-colors', target === t.id && 'bg-accent-tint')}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="text-[17px] font-semibold tracking-tight">{t.term}</span>
                        {t.aliases.length > 0 && <span className="text-footnote text-tertiary">also {t.aliases.join(', ')}</span>}
                      </div>
                      <p className="mt-1 text-subheadline leading-relaxed text-secondary">{t.meaning}</p>
                      {t.link && (t.link.startsWith('/')
                        ? <Link to={t.link} className="mt-1.5 inline-flex items-center gap-1 text-footnote font-medium text-accent hover:underline">Read more <Icon name="arrow-right" size={12} /></Link>
                        : <a href={t.link} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-footnote font-medium text-accent hover:underline">Read more <Icon name="external" size={12} /></a>)}
                    </div>
                    <div className="flex shrink-0 items-start gap-0.5 transition-opacity focus-within:opacity-100 md:opacity-0 md:group-hover:opacity-100">
                      <button onClick={() => setEditing({ id: t.id, term: t.term, aliases: t.aliases.join(', '), meaning: t.meaning, link: t.link ?? '' })}
                        className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary hover:text-primary" aria-label={`Edit ${t.term}`}><Icon name="pencil" size={15} /></button>
                      <button onClick={() => remove(t)} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary hover:text-critical" aria-label={`Remove ${t.term}`}><Icon name="trash" size={15} /></button>
                    </div>
                  </div>
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}

function TermForm({ draft, onCancel, onSaved }: { draft: Draft; onCancel: () => void; onSaved: (t: Term) => void }) {
  const [d, setD] = useState(draft)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Draft>) => {
    setD({ ...d, ...patch })
    setError(undefined)
  }
  const save = async () => {
    setBusy(true)
    const body = { term: d.term, meaning: d.meaning, link: d.link.trim() || undefined, aliases: d.aliases.split(',').map((a) => a.trim()).filter(Boolean) }
    try {
      onSaved(d.id ? await api.updateTerm({ id: d.id, ...body }) : await api.createTerm(body))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <form data-term-form onSubmit={(e) => { e.preventDefault(); void save() }} className="animate-fade-in mt-6 rounded-2xl border border-stroke-light bg-surface p-5 shadow-card">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-caption font-medium text-secondary">Word or phrase</span>
          <input autoFocus className="field w-full" value={d.term} onChange={(e) => set({ term: e.target.value })} placeholder="Guardrail" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-caption font-medium text-secondary">Also written as (optional)</span>
          <input className="field w-full" value={d.aliases} onChange={(e) => set({ aliases: e.target.value })} placeholder="guardrails, policy check" />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="mb-1.5 flex justify-between text-caption font-medium text-secondary">
          <span>What it means, in a sentence or two</span>
          <span className={cx('font-normal', d.meaning.length > MAX_MEANING ? 'text-critical' : 'text-tertiary')}>{d.meaning.length} / {MAX_MEANING}</span>
        </span>
        <textarea rows={3} className="field w-full" value={d.meaning} onChange={(e) => set({ meaning: e.target.value })}
          placeholder="A rule every resource request is checked against before anything is created." />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-caption font-medium text-secondary">Where to read more (optional)</span>
        <input className="field field-mono w-full" value={d.link} onChange={(e) => set({ link: e.target.value })} placeholder="/s/guardrails/overview" />
      </label>
      {error && <p role="alert" className="mt-3 text-footnote text-critical">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn">Cancel</button>
        <button type="submit" disabled={busy || !d.term.trim() || !d.meaning.trim() || d.meaning.length > MAX_MEANING} className="btn btn-primary">
          {busy ? 'Saving…' : d.id ? 'Save' : 'Add to the glossary'}
        </button>
      </div>
    </form>
  )
}
