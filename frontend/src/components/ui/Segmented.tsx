import { cx } from '../../lib/cx'

/** Apple-style segmented control. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex rounded-[10px] bg-surface-secondary p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-[8px] font-medium transition-all duration-150',
            size === 'sm' ? 'px-2.5 py-1 text-caption' : 'px-4 py-1.5 text-footnote',
            value === o.value ? 'bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
