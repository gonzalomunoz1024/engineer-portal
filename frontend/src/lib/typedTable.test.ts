import { describe, expect, it } from 'vitest'
import type { TableSuggestion } from '../types'
import { addColumn, addRow, gridFromClipboard, isTypedTable, madeLive, pasteGrid, removeColumn, removeRow, setCell, setHeading, tableText, typedTable } from './typedTable'

describe('typedTable', () => {
  it('pads short rows and keeps a field for every column', () => {
    const t = typedTable(['A', 'B'], [['1'], ['2', '3', '4']])
    expect(t.options?.columns?.map((c) => c.field)).toEqual(['c1', 'c2', 'c3'])
    expect(t.options?.rows).toEqual([{ c1: '1', c2: '', c3: '' }, { c1: '2', c2: '3', c3: '4' }])
    expect(isTypedTable(t)).toBe(true)
  })

  it('edits cells, headings, rows and columns without touching the block it was given', () => {
    const t = typedTable(['Name', 'Owner'], [['a', 'x'], ['b', 'y']])
    let e = setCell(t, 1, 'c2', 'z')
    e = setHeading(e, 'c1', 'Suite')
    e = addRow(e)
    e = addColumn(e)
    expect(tableText(e)).toEqual({ columns: ['Suite', 'Owner', ''], rows: [['a', 'x', ''], ['b', 'z', ''], ['', '', '']] })
    e = removeRow(e, 0)
    e = removeColumn(e, 'c1')
    expect(tableText(e)).toEqual({ columns: ['Owner', ''], rows: [['z', ''], ['', '']] })
    expect(tableText(t)).toEqual({ columns: ['Name', 'Owner'], rows: [['a', 'x'], ['b', 'y']] })
  })

  it('never reuses the field of a removed column', () => {
    let t = typedTable(['A', 'B', 'C'], [['1', '2', '3']])
    t = removeColumn(t, 'c2')
    t = addColumn(t)
    expect(t.options?.columns?.map((c) => c.field)).toEqual(['c1', 'c3', 'c4'])
  })

  it('reads cells copied from a spreadsheet, and leaves a single value alone', () => {
    expect(gridFromClipboard('Baseline\t4\r\nPCI\t5\r\n')).toEqual([['Baseline', '4'], ['PCI', '5']])
    expect(gridFromClipboard('one\ntwo')).toEqual([['one'], ['two']])
    expect(gridFromClipboard('just a value')).toBeUndefined()
  })

  it('lays a pasted grid over the table, growing it as needed', () => {
    const t = typedTable(['Suite', 'Guardrails'], [['', '']])
    const body = pasteGrid(t, 0, 'c2', [['4', 'audit'], ['5', 'payments']])
    expect(tableText(body)).toEqual({ columns: ['Suite', 'Guardrails', ''], rows: [['', '4', 'audit'], ['', '5', 'payments']] })
    const whole = pasteGrid(typedTable(['', ''], [['', '']]), -1, 'c1', [['Suite', 'Owner'], ['Baseline', 'audit'], ['PCI', 'payments']])
    expect(tableText(whole)).toEqual({ columns: ['Suite', 'Owner'], rows: [['Baseline', 'audit'], ['PCI', 'payments']] })
  })

  it('becomes a live table that keeps its title and its column names', () => {
    const t = typedTable(['Suite', 'Owner', 'Notes'], [['Baseline', 'audit', 'old']], 'Suites we run')
    const s: TableSuggestion = {
      connectionId: 'c-1', connectionName: 'Platform API', method: 'GET', path: '/suites', summary: 'List suites', transform: 'items',
      columns: [{ field: 'name', label: 'Suite' }, { field: 'owner', label: 'Owner' }], unmatched: ['Notes'], shared: 2,
    }
    const live = madeLive({ ...t, options: { ...t.options, keepTyped: true } }, s)
    expect(live).toMatchObject({
      id: t.id, type: 'table', title: 'Suites we run', transform: 'items',
      query: { connectionId: 'c-1', method: 'GET', path: '/suites' },
      options: { columns: [{ field: 'name', label: 'Suite' }, { field: 'owner', label: 'Owner' }] },
    })
    expect(live.options).not.toHaveProperty('rows')
    expect(live.options).not.toHaveProperty('keepTyped')
    expect(isTypedTable(live)).toBe(false)
  })
})
