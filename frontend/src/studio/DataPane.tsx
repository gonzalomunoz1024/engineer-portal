import { useState } from 'react'
import { JsonTree } from '../components/JsonTree'
import { Segmented } from '../components/ui/Segmented'
import { firstCollectionPath } from '../lib/data'
import { PaneTitle } from './RequestPane'
import type { StudioRun } from './useStudioRun'

/** Turns a tree path into a field path relative to each item: "[0].status" -> "status". */
export function toFieldPath(treePath: string, outputIsArray: boolean): string {
  let p = treePath
  if (outputIsArray) p = p.replace(/^\[\d+]\.?/, '')
  return p
}

/**
 * Pane 2: the data. "Response" is what the API sent; clicking a list or object makes it the
 * data for the view. "Output" is after the transform; clicking a field binds it to the slot
 * selected in pane 3. The transform itself is JSONata, for reshaping the 10% that needs it.
 */
export function DataPane({
  run,
  transform,
  onTransform,
  onPickField,
  activeField,
  pickHint,
}: {
  run: StudioRun
  transform: string
  onTransform: (t: string) => void
  onPickField?: (fieldPath: string) => void
  activeField?: string
  pickHint?: string
}) {
  const [mode, setMode] = useState<'raw' | 'output'>('output')
  const outputIsArray = Array.isArray(run.output)
  const suggestion = !transform ? firstCollectionPath(run.raw) : undefined

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PaneTitle
        n={2}
        title="Data"
        right={<Segmented size="sm" value={mode} onChange={setMode} options={[{ value: 'raw', label: 'Response' }, { value: 'output', label: 'Output' }]} />}
      />

      <div className="relative">
        <textarea
          rows={2}
          value={transform}
          onChange={(e) => onTransform(e.target.value)}
          placeholder="Transform (JSONata). Empty = the whole response."
          spellCheck={false}
          className="field field-mono"
        />
        {run.transformError && <div className="mt-1 text-caption text-critical">{run.transformError}</div>}
        {suggestion && (
          <button onClick={() => onTransform(suggestion)} className="mt-1.5 text-caption font-medium text-accent hover:underline">
            Use the list at “{suggestion}”
          </button>
        )}
      </div>

      <div className="min-h-[12rem] flex-1 overflow-auto rounded-lg border border-stroke-light bg-surface-tertiary p-3">
        {run.raw === undefined ? (
          <div className="py-10 text-center text-footnote text-tertiary">{run.running ? 'Calling the API…' : 'Run a request to see its data'}</div>
        ) : mode === 'raw' ? (
          <>
            <div className="mb-2 text-caption text-tertiary">Click a list or object to make it the view's data.</div>
            <JsonTree
              value={run.raw}
              collapsedDepth={2}
              onPick={(path, value) => {
                if (value !== null && typeof value === 'object') {
                  onTransform(path.replace(/\[0]$/, ''))
                  setMode('output')
                }
              }}
            />
          </>
        ) : (
          <>
            {pickHint && <div className="mb-2 rounded-md bg-accent-tint px-2.5 py-1.5 text-caption font-medium text-accent">{pickHint}</div>}
            <JsonTree
              value={run.output}
              collapsedDepth={outputIsArray ? 2 : 2}
              isActive={(p) => !!activeField && toFieldPath(p, outputIsArray) === activeField}
              onPick={onPickField ? (path) => onPickField(toFieldPath(path, outputIsArray)) : undefined}
            />
          </>
        )}
      </div>
      <div className="text-caption2 text-tertiary">
        JSONata tips: <code className="font-mono">results[status='fail']</code> filters, <code className="font-mono">results^(date)</code> sorts, <code className="font-mono">$count(results)</code> counts.
      </div>
    </div>
  )
}
