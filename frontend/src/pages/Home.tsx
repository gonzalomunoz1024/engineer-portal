import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/ui/Icons'
import { Skeleton } from '../components/ui/Skeleton'
import { accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import { persona } from '../lib/persona'
import type { Space } from '../types'

/** One question: what do you do? Each answer is a space, and the choice is remembered. */
export function Home() {
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [error, setError] = useState<string>()
  const remembered = persona.get()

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
          <h1 className="animate-fade-in text-[52px] leading-[1.05] font-semibold tracking-[-0.035em]">What do you do?</h1>
          <p className="animate-fade-in mt-4 text-title3 text-secondary" style={reveal(1)}>
            Pick your role. Every page here is live, so what you read is what is true right now.
          </p>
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

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {spaces === null &&
            Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
          {spaces?.map((s, i) => (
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
