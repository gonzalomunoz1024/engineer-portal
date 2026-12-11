import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { cx } from '../lib/cx'
import { renderInline } from '../lib/markdown'
import {
  addColumn,
  addRow,
  gridFromClipboard,
  madeLive,
  pasteGrid,
  removeColumn,
  removeRow,
  setCell,
  setHeading,
  tableKey,
  typedRows,
} from '../lib/typedTable'
import type { Block, TableSuggestion } from '../types'
import { knownSuggestion, suggestFor, worthAsking } from './tableSuggestions'

/**
 * A table you type, edited where it stands: click a cell and write. Enter goes down, Tab goes
 * across, and cells copied from a spreadsheet paste as cells. When the rows turn out to be what
 * one of the connected APIs already returns, a quiet line under the table offers to make it live.
 */
export function StaticTable({ block, onChange, autoFocus }: { block: Block; onChange: (b: Block) => void; autoFocus?: boolean }) {
  const columns = block.options?.columns ?? []
  const rows = typedRows(block)
  const root = useRef<HTMLDivElement>(null)
  const toast = useToast()

  // where the cursor should land once the table has been redrawn (after a new row, say)
  const [goTo, setGoTo] = useState<string>()
  useEffect(() => {
    if (!goTo) return
    root.current?.querySelector<HTMLTextAreaElement>(`[data-cell="${goTo}"]`)?.focus()
    setGoTo(undefined)
  }, [goTo, block])
  useEffect(() => {
    if (autoFocus) root.current?.querySelector<HTMLTextAreaElement>('[data-cell="h:0"]')?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onKey = (e: React.KeyboardEvent, row: number, col: number) => {
    if (e.key === 'Backspace' && col === 0 && rows.length > 1 && columns.every((c) => !rows[row][c.field])) {
      // Backspace in a row with nothing in it takes the row away
      e.preventDefault()
      onChange(removeRow(block, row))
      setGoTo(`${Math.max(0, row - 1)}:0`)
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (row + 1 >= rows.length) onChange(addRow(block))
      setGoTo(`${row + 1}:${col}`)
    } else if (e.key === 'Tab' && !e.shiftKey && row === rows.length - 1 && col === columns.length - 1) {
      // Tab out of the last cell starts the next row, the way it does in a document
      e.preventDefault()
      onChange(addRow(block))
      setGoTo(`${row + 1}:0`)
    }
  }

  const onPaste = (e: React.ClipboardEvent, row: number, field: string) => {
    const grid = gridFromClipboard(e.clipboardData.getData('text/plain'))
    if (!grid) return
    e.preventDefault()
    onChange(pasteGrid(block, row, field, grid))
  }

  const suggestion = useSuggestion(block)
  const makeLive = (s: TableSuggestion) => {
    const before = block
    onChange(madeLive(block, s))
    toast({ text: 'This table is live. It shows what the API says now.', tone: 'ok', action: { label: 'Undo', onClick: () => onChange(before) } })
  }

  return (
    <div ref={root} className="py-1" data-typed-table>
      <input
        value={block.title ?? ''}
        onChange={(e) => onChange({ ...block, title: e.target.value || undefined })}
        placeholder="Table title (optional)"
        aria-label="Table title"
        className="no-focus-ring mb-2 block w-full bg-transparent text-title3 font-semibold outline-none placeholder:font-normal placeholder:text-tertiary/60"
      />
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr>
              {columns.map((c, ci) => (
                <th key={c.field} className="group/col relative border-b border-stroke-light p-0 text-left align-bottom">
                  <Cell
                    id={`h:${ci}`}
                    value={c.label}
                    placeholder="Heading"
                    label={`Heading of column ${ci + 1}`}
                    onChange={(v) => onChange(setHeading(block, c.field, v))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        if (rows.length === 0) onChange(addRow(block))
                        setGoTo(`0:${ci}`)
                      } else if (e.key === 'Backspace' && !c.label && columns.length > 1 && rows.every((r) => !r[c.field])) {
                        // Backspace in an unnamed column with nothing in it takes the column away
                        e.preventDefault()
                        onChange(removeColumn(block, c.field))
                        setGoTo(`h:${Math.max(0, ci - 1)}`)
                      }
                    }}
                    onPaste={(e) => onPaste(e, -1, c.field)}
                    className="pb-2 text-caption font-medium uppercase tracking-wide text-tertiary"
                  />
                  {columns.length > 1 && (
                    <button
                      tabIndex={-1}
                      onClick={() => onChange(removeColumn(block, c.field))}
                      className="absolute top-0 right-0 hidden h-5 w-5 items-center justify-center rounded-full bg-surface text-tertiary shadow-sm hover:text-critical group-focus-within/col:flex group-hover/col:flex"
                      aria-label={`Remove column ${c.label || ci + 1}`}
                      title="Remove column"
                    >
                      <Icon name="close" size={11} />
                    </button>
                  )}
                </th>
              ))}
              <th className="w-8 border-b border-stroke-light p-0" aria-hidden />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri} className="group/row border-b border-stroke-light/70">
                {columns.map((c, ci) => (
                  <td key={c.field} className="p-0 align-top">
                    <Cell
                      id={`${ri}:${ci}`}
                      value={r[c.field] ?? ''}
                      label={`${c.label || `Column ${ci + 1}`}, row ${ri + 1}`}
                      onChange={(v) => onChange(setCell(block, ri, c.field, v))}
                      onKeyDown={(e) => onKey(e, ri, ci)}
                      onPaste={(e) => onPaste(e, ri, c.field)}
                      className="py-2.5"
                    />
                  </td>
                ))}
                <td className="w-8 p-0 align-middle">
                  <button
                    tabIndex={-1}
                    onClick={() => onChange(removeRow(block, ri))}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-tertiary opacity-0 hover:bg-surface-secondary hover:text-critical group-hover/row:opacity-100"
                    aria-label={`Remove row ${ri + 1}`}
                    title="Remove row"
                  >
                    <Icon name="close" size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 flex gap-1 text-footnote text-tertiary">
        <button onClick={() => { onChange(addRow(block)); setGoTo(`${rows.length}:0`) }}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-surface-secondary hover:text-primary">
          <Icon name="plus" size={13} /> Add row
        </button>
        <button onClick={() => { onChange(addColumn(block)); setGoTo(`h:${columns.length}`) }}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-surface-secondary hover:text-primary">
          <Icon name="plus" size={13} /> Add column
        </button>
      </div>

      {suggestion && (
        <div className="animate-fade-in mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-accent-tint px-4 py-3" data-live-suggestion>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <Icon name="pulse" size={15} />
          </span>
          <div className="min-w-0 flex-1 basis-64">
            <div className="text-footnote font-medium">
              {suggestion.connectionName} already has these rows{suggestion.summary ? `, as “${suggestion.summary}”` : ''}.
            </div>
            <div className="text-caption text-secondary">
              Make the table live and it stays current on its own.
              {suggestion.unmatched.length > 0 && ` ${list(suggestion.unmatched)} ${suggestion.unmatched.length === 1 ? 'is' : 'are'} not in the API and would be left out.`}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button onClick={() => onChange({ ...block, options: { ...block.options, keepTyped: true } })} className="rounded-full px-3 py-1.5 text-footnote text-secondary hover:bg-surface/60 hover:text-primary">
              Keep as typed
            </button>
            <button onClick={() => makeLive(suggestion)} className="rounded-full bg-accent px-3.5 py-1.5 text-footnote font-medium text-white hover:opacity-90">
              Make it live
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const list = (names: string[]) => names.map((n) => `“${n}”`).join(names.length === 2 ? ' and ' : ', ')

/** nothing markdown would change: such a cell is shown as the plain text field it is */
const PLAIN = /^[^*_`[\]<>~]*$/

/**
 * One cell: a text field that looks like the text it holds and grows with it. A cell holding a
 * link or bold text shows it the way readers will, and turns back into its text when you step in.
 */
function Cell({ id, value, onChange, onKeyDown, onPaste, placeholder, label, className }: {
  id: string
  value: string
  onChange: (v: string) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  onPaste: (e: React.ClipboardEvent) => void
  placeholder?: string
  label: string
  className?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [editing, setEditing] = useState(false)
  const shown = !editing && !PLAIN.test(value)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${el.scrollHeight}px`
  }, [value, shown])
  // stepping into a shown cell swaps in the text field; the cursor follows
  useEffect(() => {
    if (editing && document.activeElement !== ref.current) ref.current?.focus()
  }, [editing])

  if (shown)
    return (
      <div
        data-cell={id}
        tabIndex={0}
        role="textbox"
        aria-label={label}
        onFocus={() => setEditing(true)}
        onClick={(e) => { e.preventDefault(); setEditing(true) }}
        className={cx('cell-text cursor-text rounded-md px-3', className)}
        dangerouslySetInnerHTML={{ __html: renderInline(value) }}
      />
    )
  return (
    <textarea
      ref={ref}
      rows={1}
      data-cell={id}
      value={value}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      className={cx('no-focus-ring block w-full resize-none overflow-hidden rounded-md bg-transparent px-3 outline-none placeholder:text-tertiary/50 focus:bg-surface-secondary', className)}
    />
  )
}

/** The API that already holds this table's rows, if one does. Asked once the typing has paused. */
function useSuggestion(block: Block): TableSuggestion | undefined {
  const key = tableKey(block)
  const ask = block.options?.keepTyped !== true && worthAsking(block)
  const [, redraw] = useState(0)

  useEffect(() => {
    if (!ask || knownSuggestion(block) !== undefined) return
    let stale = false
    const t = setTimeout(() => {
      suggestFor(block).finally(() => { if (!stale) redraw((n) => n + 1) })
    }, 700)
    return () => {
      stale = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ask])

  // while a changed table waits for its answer the last one stays, so the line does not blink as you type
  const last = useRef<TableSuggestion | undefined>(undefined)
  const known = knownSuggestion(block)
  if (known !== undefined) last.current = known ?? undefined
  return ask ? last.current : undefined
}
