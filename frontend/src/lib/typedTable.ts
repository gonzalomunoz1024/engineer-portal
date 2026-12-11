import type { Block, Column, TableSuggestion } from '../types'

/**
 * A typed table: a table block that carries its own rows and asks no API. People type it in the
 * editor, and imported documents arrive with their tables in this shape, so any of them can be
 * handed to an API later ("Make it live") without retyping.
 */

export type TypedRow = Record<string, string>

const newId = () => Math.random().toString(36).slice(2, 10)

export function typedTable(headers: string[], rows: string[][], title?: string): Block {
  const width = Math.max(headers.length, ...rows.map((r) => r.length), 1)
  const columns: Column[] = Array.from({ length: width }, (_, i) => ({ field: `c${i + 1}`, label: (headers[i] ?? '').trim() }))
  return {
    id: newId(),
    type: 'table',
    ...(title ? { title } : {}),
    options: {
      columns,
      rows: rows.map((r) => Object.fromEntries(columns.map((c, i) => [c.field, (r[i] ?? '').trim()]))),
    },
  }
}

/** True for a table someone typed: it carries its own rows and asks no API. */
export function isTypedTable(b: Block): boolean {
  return b.type === 'table' && !b.query && Array.isArray(b.options?.rows)
}

export function typedRows(b: Block): TypedRow[] {
  return Array.isArray(b.options?.rows) ? (b.options!.rows as TypedRow[]) : []
}

/** Column headings and cell text of a typed table, in the shape the matcher asks for. */
export function tableText(b: Block): { columns: string[]; rows: string[][] } {
  const cols = b.options?.columns ?? []
  return { columns: cols.map((c) => c.label), rows: typedRows(b).map((r) => cols.map((c) => r[c.field] ?? '')) }
}

// ---- editing ------------------------------------------------------------------------------

const withTable = (b: Block, columns: Column[], rows: TypedRow[]): Block => ({ ...b, options: { ...b.options, columns, rows } })
const cols = (b: Block) => b.options?.columns ?? []

/** A field name no column uses yet. Fields are never reused, so a cell can not land in a new column by accident. */
function nextField(columns: Column[]): string {
  const taken = new Set(columns.map((c) => c.field))
  let n = columns.length + 1
  while (taken.has(`c${n}`)) n++
  return `c${n}`
}

export function setCell(b: Block, row: number, field: string, value: string): Block {
  return withTable(b, cols(b), typedRows(b).map((r, i) => (i === row ? { ...r, [field]: value } : r)))
}

export function setHeading(b: Block, field: string, label: string): Block {
  return withTable(b, cols(b).map((c) => (c.field === field ? { ...c, label } : c)), typedRows(b))
}

export function addRow(b: Block, at = typedRows(b).length): Block {
  const rows = typedRows(b)
  const blank = Object.fromEntries(cols(b).map((c) => [c.field, '']))
  return withTable(b, cols(b), [...rows.slice(0, at), blank, ...rows.slice(at)])
}

export function removeRow(b: Block, row: number): Block {
  return withTable(b, cols(b), typedRows(b).filter((_, i) => i !== row))
}

export function addColumn(b: Block): Block {
  const field = nextField(cols(b))
  return withTable(b, [...cols(b), { field, label: '' }], typedRows(b).map((r) => ({ ...r, [field]: '' })))
}

export function removeColumn(b: Block, field: string): Block {
  return withTable(b, cols(b).filter((c) => c.field !== field),
    typedRows(b).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== field))))
}

/**
 * Cells copied from a spreadsheet arrive as lines of tab-separated text. Returns them as a grid,
 * or nothing when the text is one plain value that should paste the ordinary way.
 */
export function gridFromClipboard(text: string): string[][] | undefined {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n')
  if (lines.length < 2 && !text.includes('\t')) return undefined
  return lines.map((l) => l.split('\t').map((c) => c.trim()))
}

/** Lays a pasted grid over the table from one cell, adding the rows and columns it needs. `row` -1 is the heading row. */
export function pasteGrid(b: Block, row: number, field: string, grid: string[][]): Block {
  let out = b
  const startCol = Math.max(0, cols(b).findIndex((c) => c.field === field))
  const width = Math.max(...grid.map((r) => r.length))
  while (cols(out).length < startCol + width) out = addColumn(out)
  const body = row < 0 ? grid.slice(1) : grid
  const startRow = Math.max(0, row)
  while (typedRows(out).length < startRow + body.length) out = addRow(out)
  const columns = cols(out).map((c, i) => (row < 0 && grid[0][i - startCol] !== undefined ? { ...c, label: grid[0][i - startCol] } : c))
  const rows = typedRows(out).map((r, ri) => {
    const line = body[ri - startRow]
    if (!line) return r
    const next = { ...r }
    line.forEach((v, ci) => { next[columns[startCol + ci].field] = v })
    return next
  })
  return withTable(out, columns, rows)
}

// ---- making it live -----------------------------------------------------------------------

/** The same table, read from the API the suggestion names. The typed rows go; the heading and the column names stay. */
export function madeLive(b: Block, s: TableSuggestion): Block {
  const rest = { ...b.options }
  delete rest.rows
  delete rest.keepTyped
  return {
    ...b,
    title: b.title || s.summary || undefined,
    query: { connectionId: s.connectionId, method: s.method, path: s.path, params: {} },
    transform: s.transform ?? '',
    options: { ...rest, bind: {}, columns: s.columns.map((c) => ({ field: c.field, label: c.label })) },
  }
}

/** A text that changes whenever the table's words change, so a suggestion is only asked for again when it could differ. */
export function tableKey(b: Block): string {
  return JSON.stringify(tableText(b))
}
