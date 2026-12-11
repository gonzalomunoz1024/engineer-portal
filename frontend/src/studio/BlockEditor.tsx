import { useMemo, useRef, useState, useEffect } from 'react'
import { Icon } from '../components/ui/Icons'
import { Segmented } from '../components/ui/Segmented'
import { suggest } from '../lib/data'
import type { Block, Connection, QuerySpec, Variable } from '../types'
import { ViewRenderer } from '../views/renderers'
import { VIEW } from '../views/catalog'
import { BindPane, addColumn } from './BindPane'
import { DataPane } from './DataPane'
import { Label, RequestPane } from './RequestPane'
import { useStudioRun } from './useStudioRun'

const EMPTY_QUERY = (connectionId = ''): QuerySpec => ({ connectionId, method: 'GET', path: '', params: {} })

/**
 * Feature 1, the point and bind Studio. Three panes in the order data flows:
 * request -> data (+ transform) -> view. Every edit re-renders the preview at once.
 */
export function BlockEditor({
  block,
  onChange,
  connections,
  variables,
  testVars,
  onTestVar,
}: {
  block: Block
  onChange: (b: Block) => void
  connections: Connection[]
  variables: Variable[]
  testVars: Record<string, string>
  onTestVar: (name: string, value: string) => void
}) {
  const run = useStudioRun(block, testVars)
  const [activeSlot, setActiveSlot] = useState<string>()

  // ⌘↵ or Ctrl↵ runs the request from anywhere in the Studio
  const runNow = run.run
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        runNow()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [runNow])
  const suggestions = useMemo(() => (run.output === undefined ? [] : suggest(run.output)), [run.output])
  const isText = block.type === 'prose' || block.type === 'callout'
  const usesData = !!block.query

  const pickField = (field: string) => {
    if (isText) return insertToken(field)
    if (!activeSlot) return
    if (activeSlot === 'columns') {
      onChange({ ...block, options: { ...block.options, columns: addColumn(block.options?.columns, field) } })
      return
    }
    onChange({ ...block, options: { ...block.options, bind: { ...(block.options?.bind ?? {}), [activeSlot]: field } } })
    // move on to the next unbound slot, so binding feels like a single gesture
    const slots = VIEW[block.type]?.slots ?? []
    const next = slots.find((s) => s.key !== activeSlot && block.options?.bind?.[s.key] === undefined)
    setActiveSlot(next?.key)
  }

  // ---- text blocks: markdown with optional live tokens ----------------------------------
  const textRef = useRef<HTMLTextAreaElement>(null)
  const insertToken = (field: string) => {
    const token = `{{data.${field}}}`
    const el = textRef.current
    const md = block.markdown ?? ''
    const at = el ? el.selectionStart : md.length
    onChange({ ...block, markdown: md.slice(0, at) + token + md.slice(at) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(at + token.length, at + token.length)
    })
  }

  if (isText) {
    return (
      <div className="grid h-full min-h-0 grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex min-h-0 flex-col gap-4">
          <div className="flex items-center gap-3">
            <Segmented
              size="sm"
              value={block.type}
              onChange={(t) => onChange({ ...block, type: t })}
              options={[{ value: 'prose', label: 'Text' }, { value: 'callout', label: 'Callout' }]}
            />
            {block.type === 'callout' && (
              <select className="field w-32" value={(block.options?.tone as string) ?? 'info'} onChange={(e) => onChange({ ...block, options: { ...block.options, tone: e.target.value } })}>
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            )}
            <div className="flex-1" />
            <button
              className="inline-flex items-center gap-1.5 text-caption font-medium text-accent"
              onClick={() => onChange({ ...block, query: usesData ? undefined : EMPTY_QUERY(connections[0]?.id) })}
            >
              <Icon name={usesData ? 'close' : 'plug'} size={13} /> {usesData ? 'Stop using live data' : 'Use live data'}
            </button>
          </div>
          <textarea
            ref={textRef}
            value={block.markdown ?? ''}
            onChange={(e) => onChange({ ...block, markdown: e.target.value })}
            placeholder="Write in Markdown. **bold**, lists, links."
            className="field min-h-[14rem] flex-1 text-[15px] leading-relaxed"
          />
          {usesData && (
            <div className="grid grid-cols-1 gap-5 rounded-xl border border-stroke-light p-4 lg:grid-cols-2">
              <RequestPane query={block.query!} onChange={(q) => onChange({ ...block, query: q })} connections={connections}
                variables={variables} testVars={testVars} onTestVar={onTestVar} run={run} />
              <div className="h-[26rem]">
                <DataPane run={run} transform={block.transform ?? ''} onTransform={(t) => onChange({ ...block, transform: t || undefined })}
                  onPickField={insertToken} pickHint="Click a field to insert it as a live value at the cursor." />
              </div>
            </div>
          )}
        </div>
        <div>
          <Label>Preview</Label>
          <div className="rounded-xl border border-stroke-light p-6">
            <ViewRenderer block={block} data={run.output} vars={testVars} />
          </div>
        </div>
      </div>
    )
  }

  // ---- data views -------------------------------------------------------------------------
  const query = block.query ?? EMPTY_QUERY(connections[0]?.id)
  const spec = VIEW[block.type]
  const hint = activeSlot === 'columns'
    ? 'Click fields to add them as columns.'
    : activeSlot
      ? `Click the field to use as “${spec?.slots.find((s) => s.key === activeSlot)?.label}”.`
      : undefined

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(250px,0.85fr)_minmax(300px,1.1fr)_minmax(320px,1.2fr)]">
      <div className="min-h-0 overflow-y-auto pr-1">
        <RequestPane query={query} onChange={(q) => onChange({ ...block, query: q })} connections={connections}
          variables={variables} testVars={testVars} onTestVar={onTestVar} run={run} />
      </div>
      <div className="min-h-[24rem]">
        <DataPane
          run={run}
          transform={block.transform ?? ''}
          onTransform={(t) => onChange({ ...block, transform: t || undefined })}
          onPickField={pickField}
          activeField={activeSlot && activeSlot !== 'columns' ? block.options?.bind?.[activeSlot] : undefined}
          pickHint={hint}
        />
      </div>
      <div className="min-h-0 space-y-5 overflow-y-auto pr-1">
        <BindPane block={{ ...block, query }} output={run.output} suggestions={suggestions} activeSlot={activeSlot}
          onActiveSlot={setActiveSlot} onChange={onChange} />
        <div>
          <Label>Preview</Label>
          <div className="rounded-xl border border-stroke-light p-5">
            {run.output === undefined ? (
              <div className="py-8 text-center text-footnote text-tertiary">
                {run.result && !run.result.ok ? run.result.error : 'The view appears here as soon as there is data.'}
              </div>
            ) : (
              <>
                {block.title && <div className="mb-3 text-title3 font-semibold">{block.title}</div>}
                <ViewRenderer block={block} data={run.output} vars={testVars} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
