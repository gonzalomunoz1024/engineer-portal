import { useEffect, useState } from 'react'

const R = 8.5
const CIRC = 2 * Math.PI * R

/**
 * The Atlas coverage ring, repurposed: how much a reader can trust this page right now.
 * The score and level come from the backend's freshness guardian.
 */
export function FreshnessRing({
  score,
  level,
  size = 22,
}: {
  score: number
  level: 'good' | 'warning' | 'critical'
  size?: number
}) {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setProgress(score), 250)
    return () => clearTimeout(t)
  }, [score])
  const color =
    level === 'good' ? 'var(--color-healthy)' : level === 'warning' ? 'var(--color-warning)' : 'var(--color-critical)'
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-label={`Freshness ${score} of 100`} role="img">
      <circle cx="11" cy="11" r={R} fill="none" stroke={color} strokeOpacity="0.18" strokeWidth="3" />
      <circle
        cx="11"
        cy="11"
        r={R}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={CIRC}
        strokeDashoffset={CIRC * (1 - progress / 100)}
        transform="rotate(-90 11 11)"
        style={{ transition: 'stroke-dashoffset 900ms var(--ease-out-quint)' }}
      />
    </svg>
  )
}
