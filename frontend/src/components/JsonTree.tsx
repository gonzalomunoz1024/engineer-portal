import { useState } from 'react'
import { cx } from '../lib/cx'

interface Props {
  value: unknown
  /** clicking a node reports its path ("results[0].status") */
  onPick?: (path: string, value: unknown) => void
  /** highlight nodes whose path matches */
  isActive?: (path: string) => boolean
  collapsedDepth?: number
  className?: string
}

/** A quiet, clickable JSON tree. In the Studio a click binds a field; in pages it just reads. */
export function JsonTree({ value, onPick, isActive, collapsedDepth = 2, className }: Props) {
  return (
    <div className={cx('font-mono text-[12.5px] leading-[1.7]', className)}>
      <Node name={null} value={value} path="" depth={0} onPick={onPick} isActive={isActive} collapsedDepth={collapsedDepth} />
    </div>
  )
}

interface NodeProps {
  name: string | null
  value: unknown
  path: string
  depth: number
  onPick?: (path: string, value: unknown) => void
  isActive?: (path: string) => boolean
  collapsedDepth: number
}

function Node({ name, value, path, depth, onPick, isActive, collapsedDepth }: NodeProps) {
  const isArr = Array.isArray(value)
  const isObj = value !== null && typeof value === 'object' && !isArr
  const [open, setOpen] = useState(depth < collapsedDepth)
  const active = isActive?.(path) ?? false

  const label =
    name === null ? null : (
      <span className="json-key">
        {name}
        <span className="text-tertiary">: </span>
      </span>
    )

  const pick = (e: React.MouseEvent) => {
    if (!onPick) return
    e.stopPropagation()
    onPick(path, value)
  }

  if (isArr || isObj) {
    const entries: [string, unknown][] = isArr
      ? (value as unknown[]).slice(0, 50).map((v, i) => [String(i), v])
      : Object.entries(value as Record<string, unknown>)
    const count = isArr ? (value as unknown[]).length : entries.length
    return (
      <div>
        <div
          className={cx(
            'group -mx-1 flex cursor-pointer items-center rounded px-1',
            onPick && 'hover:bg-accent-tint',
            active && 'bg-accent-tint ring-1 ring-accent/40',
          )}
          onClick={onPick ? pick : () => setOpen((o) => !o)}
        >
          <button
            className="mr-1 w-3 text-tertiary"
            onClick={(e) => {
              e.stopPropagation()
              setOpen((o) => !o)
            }}
            aria-label={open ? 'Collapse' : 'Expand'}
          >
            {open ? '▾' : '▸'}
          </button>
          {label}
          <span className="text-tertiary">
            {isArr ? `[${count}]` : `{${count}}`}
            {!open && ' …'}
          </span>
          {onPick && <span className="ml-2 hidden text-caption2 text-accent group-hover:inline">use</span>}
        </div>
        {open && (
          <div className="ml-4 border-l border-stroke-light pl-2">
            {entries.map(([k, v]) => (
              <Node
                key={k}
                name={isArr ? `${k}` : k}
                value={v}
                path={isArr ? `${path}[${k}]` : path ? `${path}.${k}` : k}
                depth={depth + 1}
                onPick={onPick}
                isActive={isActive}
                collapsedDepth={collapsedDepth}
              />
            ))}
            {isArr && count > 50 && <div className="text-tertiary">… {count - 50} more</div>}
          </div>
        )}
      </div>
    )
  }

  const cls =
    typeof value === 'string' ? 'json-string' : typeof value === 'number' ? 'json-number' : 'json-bool'
  const shown = typeof value === 'string' ? `"${value.length > 120 ? value.slice(0, 120) + '…' : value}"` : String(value)
  return (
    <div
      className={cx(
        'group -mx-1 flex rounded px-1 pl-4',
        onPick && 'cursor-pointer hover:bg-accent-tint',
        active && 'bg-accent-tint ring-1 ring-accent/40',
      )}
      onClick={pick}
    >
      {label}
      <span className={cx(cls, 'break-all')}>{shown}</span>
      {onPick && <span className="ml-2 hidden shrink-0 text-caption2 text-accent group-hover:inline">use</span>}
    </div>
  )
}
