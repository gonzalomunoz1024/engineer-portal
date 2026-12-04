export const ACCENTS = ['blue', 'green', 'orange', 'violet', 'pink', 'teal', 'gray'] as const

export function accentVar(accent?: string): string {
  return `var(--accent-${ACCENTS.includes(accent as (typeof ACCENTS)[number]) ? accent : 'blue'})`
}

export function accentTint(accent?: string, pct = 12): string {
  return `color-mix(in srgb, ${accentVar(accent)} ${pct}%, transparent)`
}
