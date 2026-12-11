import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { cx } from '../lib/cx'
import type { Block } from '../types'
import { Diagram } from '../views/Diagram'

/** Starting points, so nobody faces an empty box: pick one and change the words. */
export const DIAGRAM_STARTS: { label: string; source: string }[] = [
  { label: 'Flow', source: 'flowchart LR\n  start([Start]) --> check{A decision}\n  check -- yes --> done([Done])\n  check -- no --> fix[Fix it]\n  fix --> check' },
  { label: 'Sequence', source: 'sequenceDiagram\n  participant You\n  participant Portal\n  participant API\n  You->>Portal: Open a page\n  Portal->>API: Ask for live data\n  API-->>Portal: Answer\n  Portal-->>You: Page with today\'s data' },
  { label: 'States', source: 'stateDiagram-v2\n  [*] --> Draft\n  Draft --> Published: publish\n  Published --> Draft: edit\n  Published --> [*]' },
  { label: 'Timeline', source: 'timeline\n  title How we got here\n  2024 : First version\n  2025 : Opened to every team\n  2026 : Live data on every page' },
]

/**
 * A diagram on the canvas. You see the drawing; press it and its text opens underneath, and the
 * drawing follows as you type. The text is Mermaid, which most engineers already know.
 */
export function DiagramEditor({ block, onChange, selected, onSelect, autoFocus }: {
  block: Block
  onChange: (b: Block) => void
  selected: boolean
  onSelect: () => void
  autoFocus?: boolean
}) {
  const source = block.markdown ?? ''
  // the drawing follows the typing a beat behind, so it does not flash an error on every half-typed line
  const [drawn, setDrawn] = useState(source)
  useEffect(() => {
    const t = setTimeout(() => setDrawn(source), 350)
    return () => clearTimeout(t)
  }, [source])
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`
  }, [source, selected])
  const open = selected || !source.trim()

  return (
    <div data-diagram-editor onClick={onSelect}
      className={cx('relative -mx-3 rounded-xl px-3 py-3 transition', selected ? 'ring-2 ring-accent' : 'cursor-pointer hover:ring-1 hover:ring-stroke')}>
      <input
        value={block.title ?? ''}
        onChange={(e) => onChange({ ...block, title: e.target.value || undefined })}
        placeholder="Diagram title (optional)"
        aria-label="Diagram title"
        className="no-focus-ring mb-2 block w-full bg-transparent text-title3 font-semibold outline-none placeholder:font-normal placeholder:text-tertiary/60"
      />
      {source.trim() ? (
        <Diagram source={drawn} />
      ) : (
        <div className="rounded-lg border border-dashed border-stroke px-4 py-5">
          <div className="flex items-center gap-2 text-body font-medium"><Icon name="diagram" size={18} className="text-accent" /> Start from an example</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {DIAGRAM_STARTS.map((s) => (
              <button key={s.label} data-diagram-start={s.label} onClick={() => onChange({ ...block, markdown: s.source })}
                className="rounded-full border border-stroke-light px-3.5 py-1.5 text-footnote font-medium text-secondary transition hover:border-accent hover:bg-accent-tint hover:text-accent">
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {open && (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-caption text-tertiary">
            <span>The diagram as text (Mermaid). Change a word and the drawing follows.</span>
            <a href="https://mermaid.js.org/intro/syntax-reference.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-secondary">
              How to write one <Icon name="external" size={11} />
            </a>
          </div>
          <textarea
            ref={area}
            autoFocus={autoFocus && !!source.trim()}
            value={source}
            onChange={(e) => onChange({ ...block, markdown: e.target.value })}
            spellCheck={false}
            aria-label="Diagram text"
            placeholder={'flowchart LR\n  a[First] --> b[Then]'}
            className="field field-mono block w-full resize-none !text-[12.5px] leading-[1.6]"
          />
        </div>
      )}
    </div>
  )
}
