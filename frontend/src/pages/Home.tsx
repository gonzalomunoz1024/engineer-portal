import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { Modal } from '../components/ui/Overlay'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { persona } from '../lib/persona'
import type { Space } from '../types'

/**
 * Engineering Portal's front door. Readers answer one question (what do you do?) and land in their
 * role's space; teams keep their own docs in team spaces and can add theirs in one step.
 */
export function Home() {
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [error, setError] = useState<string>()
  const [adding, setAdding] = useState(false)
  const remembered = persona.get()
  const roles = spaces?.filter((s) => s.kind !== 'team') ?? null
  const teams = spaces?.filter((s) => s.kind === 'team') ?? null

  useEffect(() => {
    api.spaces().then(setSpaces).catch((e: Error) => setError(e.message))
  }, [])

  const mine = spaces?.find((s) => s.slug === remembered)
  const reveal = (i: number) => ({ animationDelay: `${i * 60}ms`, animationFillMode: 'backwards' as const })

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="ambient-blob ambient-blob-1" />
      <div aria-hidden className="ambient-blob ambient-blob-2" />
      <div aria-hidden className="ambient-blob ambient-blob-3" />

      <main className="relative mx-auto max-w-5xl px-6 pt-20 pb-24">
        <div className="text-center">
          <h1 className="animate-fade-in text-[56px] leading-[1.05] font-semibold tracking-[-0.035em]">Engineering Portal</h1>
          <p className="animate-fade-in mx-auto mt-4 max-w-xl text-title3 text-secondary" style={reveal(1)}>
            Live documentation for every team. Every page reads real data, so what you read is what is true right now.
          </p>
          <h2 className="animate-fade-in mt-14 text-[34px] leading-tight font-semibold tracking-[-0.03em]" style={reveal(2)}>What do you do?</h2>
          <p className="animate-fade-in mt-2 text-body text-secondary" style={reveal(2)}>Pick your role.</p>
          {mine && (
            <Link
              to={`/s/${mine.slug}`}
              className="animate-fade-in mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-subheadline font-medium text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              style={reveal(2)}
            >
              Continue as {mine.name}
              <Icon name="arrow-right" size={16} />
            </Link>
          )}
        </div>

        {error && <p className="mt-16 text-center text-footnote text-critical">{error}</p>}

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles === null &&
            Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
          {roles?.map((s, i) => (
            <Link
              key={s.id}
              to={`/s/${s.slug}`}
              onClick={() => persona.set(s.slug)}
              className="animate-fade-in group relative flex flex-col rounded-xl border border-stroke-light bg-surface/80 p-5 shadow-card backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
              style={reveal(i + 2)}
            >
              <div
                className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg text-[22px]"
                style={{ background: accentTint(s.accent), color: accentVar(s.accent) }}
              >
                {s.icon || s.name.charAt(0)}
              </div>
              <div className="text-[17px] font-semibold tracking-tight">{s.name}</div>
              {s.tagline && <div className="mt-1 text-footnote text-secondary">{s.tagline}</div>}
              <Icon
                name="arrow-right"
                size={16}
                className="absolute top-5 right-5 text-tertiary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
              />
            </Link>
          ))}
        </div>

        <section className="mt-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-title2 font-semibold tracking-tight">Team docs</h2>
              <p className="mt-1 text-footnote text-secondary">Every team keeps its own pages here, next to everyone else's.</p>
            </div>
            <button onClick={() => setAdding(true)} className="btn btn-primary">
              <Icon name="plus" size={15} /> Add your team
            </button>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams?.map((s) => (
              <Link key={s.id} to={`/s/${s.slug}`}
                className="group flex items-center gap-4 rounded-xl border border-stroke-light bg-surface/80 p-4 shadow-card backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[22px]" style={{ background: accentTint(s.accent), color: accentVar(s.accent) }}>
                  {s.icon || s.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-semibold tracking-tight">{s.name}</div>
                  {s.tagline && <div className="truncate text-footnote text-secondary">{s.tagline}</div>}
                </div>
              </Link>
            ))}
            {teams !== null && (
              <button onClick={() => setAdding(true)}
                className="flex items-center gap-4 rounded-xl border border-dashed border-stroke p-4 text-left text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-secondary"><Icon name="plus" size={18} /></span>
                <span>
                  <span className="block text-[16px] font-semibold">Add your team</span>
                  <span className="block text-footnote text-tertiary">Your own space, in a minute</span>
                </span>
              </button>
            )}
          </div>
        </section>

        {adding && <AddTeam onClose={() => setAdding(false)} />}

        {spaces?.length === 0 && (
          <div className="mt-6 text-center text-footnote text-secondary">
            No spaces yet.{' '}
            <Link to="/hub?tab=spaces" className="font-medium text-accent hover:underline">
              Create the first one in the Hub
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}

const ICONS = ['🛠️', '🚀', '🔑', '🗄️', '📦', '🛰️', '💳', '📱', '🧪', '🌐', '⚙️', '📊']
const ACCENTS = ['blue', 'green', 'orange', 'violet', 'pink', 'teal']

/** One short form: who you are and what you own. The team lands in its new space, ready for a first page. */
function AddTeam({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [icon, setIcon] = useState(ICONS[0])
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()

  const create = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const accent = ACCENTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % ACCENTS.length]
      const s = await api.createSpace({ name: name.trim(), tagline: tagline.trim() || undefined, icon, accent, order: 50, kind: 'team' })
      onClose()
      navigate(`/s/${s.slug}`)
      toast({ text: `${s.name} is in the portal. Add your first page.`, tone: 'ok' })
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} width="max-w-md">
      <form onSubmit={(e) => { e.preventDefault(); void create() }} className="p-6">
        <h2 className="text-title3 font-semibold">Add your team</h2>
        <p className="mt-1 text-footnote text-secondary">Your team gets its own space. Anyone can read it; your team writes it.</p>
        <label className="mt-5 block text-caption font-medium text-secondary">Team name</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Payments platform" className="field mt-1.5 w-full" />
        <label className="mt-4 block text-caption font-medium text-secondary">What you own</label>
        <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Checkout, refunds and payouts" className="field mt-1.5 w-full" />
        <div className="mt-4 text-caption font-medium text-secondary">Icon</div>
        <div className="mt-1.5 grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Icon">
          {ICONS.map((i) => (
            <button type="button" key={i} role="radio" aria-checked={icon === i} onClick={() => setIcon(i)}
              className={cx('flex h-10 items-center justify-center rounded-lg text-[20px] transition', icon === i ? 'bg-accent-tint ring-2 ring-accent' : 'hover:bg-surface-secondary')}>
              {i}
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button type="submit" disabled={!name.trim() || busy} className="btn btn-primary">{busy ? 'Adding…' : 'Add team'}</button>
        </div>
      </form>
    </Modal>
  )
}
