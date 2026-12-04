import { Icon } from '../components/ui/Icons'
import { Segmented } from '../components/ui/Segmented'
import { cx } from '../lib/cx'
import { fieldPaths, humanize, type Suggestion } from '../lib/data'
import type { Block, BlockOptions, Column, ViewType } from '../types'
import { CATALOG, VIEW } from '../views/catalog'
import { Label, PaneTitle } from './RequestPane'

/** Pane 3, top half: which view, and which field goes where. */
export function BindPane({
  block,
  output,
  suggestions,
  activeSlot,
  onActiveSlot,
  onChange,
}: {
  block: Block
  output: unknown
  suggestions: Suggestion[]
  activeSlot?: string
  onActiveSlot: (slot: string | undefined) => void
  onChange: (b: Block) => void
}) {
  const spec = VIEW[block.type]
  const fields = fieldPaths(output)
  const options = block.options ?? {}
  const setOptions = (o: BlockOptions) => onChange({ ...block, options: o })
  const setOpt = (k: string, v: unknown) => setOptions({ ...options, [k]: v })
  const setBind = (slot: string, field: string | undefined) => {
    const bind = { ...(options.bind ?? {}) }
    if (field === undefined) delete bind[slot]
    else bind[slot] = field
    setOptions({ ...options, bind })
  }
  const suggested = new Set(suggestions.map((s) => s.type))

  const switchType = (type: ViewType) => {
    const s = suggestions.find((x) => x.type === type)
    onActiveSlot(undefined)
    onChange({ ...block, type, options: s ? { ...s.options } : { bind: {} } })
  }

  const choices = CATALOG.filter((v) => v.live || v.type === 'prose')
  return (
    <div className="space-y-4">
      <PaneTitle n={3} title="View" />
      <div className="grid grid-cols-3 gap-1.5">
        {[...choices].sort((a, b) => Number(suggested.has(b.type)) - Number(suggested.has(a.type))).map((v) => (
          <button
            key={v.type}
            onClick={() => switchType(v.type)}
            title={v.description}
            className={cx(
              'relative flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-caption transition',
              block.type === v.type ? 'border-accent bg-accent-tint text-accent' : 'border-stroke-light text-secondary hover:border-stroke hover:text-primary',
            )}
          >
            <Icon name={v.icon} size={17} />
            {v.label}
            {suggested.has(v.type) && block.type !== v.type && (
              <span className="absolute -top-1.5 right-1 rounded-full bg-accent px-1.5 text-[9px] leading-[14px] font-semibold text-white">fits</span>
            )}
          </button>
        ))}
      </div>

      <div>
        <Label>Title</Label>
        <input className="field" value={block.title ?? ''} placeholder={spec?.label} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
      </div>

      {spec?.slots.length > 0 && (
        <div>
          <Label>Fields</Label>
          <div className="space-y-1.5">
            {spec.slots.map((slot) => {
              const bound = options.bind?.[slot.key]
              const active = activeSlot === slot.key
              return (
                <div key={slot.key} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 text-footnote text-secondary">
                    {slot.label}
                    {slot.required && <span className="text-tertiary"> *</span>}
                  </span>
                  <button
                    onClick={() => onActiveSlot(active ? undefined : slot.key)}
                    className={cx(
                      'flex min-w-0 flex-1 items-center gap-2 rounded-md border px-2.5 py-1.5 text-left font-mono text-[12.5px] transition',
                      active ? 'border-accent bg-accent-tint text-accent ring-3 ring-accent-tint' : 'border-stroke-light hover:border-stroke',
                      bound === undefined && !active && 'text-tertiary',
                    )}
                  >
                    <span className="truncate">{active ? 'click a field in Output…' : bound === undefined ? 'choose' : bound || '(the value itself)'}</span>
                  </button>
                  <select
                    className="field w-8 shrink-0 cursor-pointer px-1 opacity-60 hover:opacity-100"
                    value=""
                    onChange={(e) => e.target.value && setBind(slot.key, e.target.value === '∅' ? '' : e.target.value)}
                    aria-label={`Pick ${slot.label} from a list`}
                    title="Pick from a list"
                  >
                    <option value="">⋯</option>
                    <option value="∅">(the value itself)</option>
                    {fields.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                  {bound !== undefined && (
                    <button onClick={() => setBind(slot.key, undefined)} className="text-tertiary hover:text-critical" aria-label="Unbind">
                      <Icon name="close" size={13} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {block.type === 'table' && (
        <ColumnsEditor
          columns={options.columns ?? []}
          fields={fields}
          active={activeSlot === 'columns'}
          onActive={() => onActiveSlot(activeSlot === 'columns' ? undefined : 'columns')}
          onChange={(cols) => setOpt('columns', cols)}
        />
      )}

      {block.type === 'stat' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Label text</Label>
            <input className="field" value={(options.label as string) ?? ''} onChange={(e) => setOpt('label', e.target.value)} />
          </div>
          <div>
            <Label>Format</Label>
            <select className="field" value={(options.format as string) ?? ''} onChange={(e) => setOpt('format', e.target.value || undefined)}>
              <option value="">Number</option>
              <option value="percent">Percent</option>
              <option value="duration-ms">Duration (ms)</option>
            </select>
          </div>
        </div>
      )}

      {block.type === 'chart' && (
        <div className="flex items-center gap-3">
          <Label inline>Style</Label>
          <Segmented size="sm" value={(options.kind as string) ?? 'line'} onChange={(k) => setOpt('kind', k)} options={[{ value: 'line', label: 'Line' }, { value: 'bar', label: 'Bars' }]} />
        </div>
      )}

      {block.type === 'code' && (
        <div>
          <Label>Language</Label>
          <input className="field" value={(options.language as string) ?? ''} placeholder="rego, yaml, bash…" onChange={(e) => setOpt('language', e.target.value)} />
        </div>
      )}
    </div>
  )
}

function ColumnsEditor({
  columns,
  fields,
  active,
  onActive,
  onChange,
}: {
  columns: Column[]
  fields: string[]
  active: boolean
  onActive: () => void
  onChange: (c: Column[]) => void
}) {
  const move = (i: number, d: number) => {
    const next = columns.slice()
    const [c] = next.splice(i, 1)
    next.splice(Math.max(0, Math.min(next.length, i + d)), 0, c)
    onChange(next)
  }
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label inline>Columns</Label>
        <button
          onClick={onActive}
          className={cx('rounded-full px-2.5 py-0.5 text-caption font-medium', active ? 'bg-accent text-white' : 'text-accent hover:bg-accent-tint')}
        >
          {active ? 'Click fields to add…' : 'Add from data'}
        </button>
      </div>
      <div className="space-y-1.5">
        {columns.map((c, i) => (
          <div key={`${c.field}${i}`} className="flex items-center gap-1.5">
            <select className="field field-mono w-[45%]" value={c.field} onChange={(e) => onChange(columns.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)))}>
              {[c.field, ...fields.filter((f) => f !== c.field)].map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <input className="field flex-1" value={c.label} onChange={(e) => onChange(columns.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <button onClick={() => move(i, -1)} disabled={i === 0} className="text-tertiary hover:text-primary" aria-label="Move up"><Icon name="chevron-up" size={13} /></button>
            <button onClick={() => move(i, 1)} disabled={i === columns.length - 1} className="text-tertiary hover:text-primary" aria-label="Move down"><Icon name="chevron-down" size={13} /></button>
            <button onClick={() => onChange(columns.filter((_, j) => j !== i))} className="text-tertiary hover:text-critical" aria-label="Remove column"><Icon name="close" size={13} /></button>
          </div>
        ))}
        {columns.length === 0 && <div className="text-caption text-tertiary">All fields are shown until you pick columns.</div>}
      </div>
    </div>
  )
}

export function addColumn(columns: Column[] | undefined, field: string): Column[] {
  const cols = columns ?? []
  if (cols.some((c) => c.field === field)) return cols
  return [...cols, { field, label: humanize(field) }]
}
