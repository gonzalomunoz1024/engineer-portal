import { api } from '../lib/api'
import { tableKey, tableText } from '../lib/typedTable'
import type { Block, TableSuggestion } from '../types'

// answers are remembered by the table's words, so the import screen and the editor never ask twice
const answers = new Map<string, TableSuggestion | null>()

/** True when a table has enough in it to be recognised: two named columns and a row with two values. */
export function worthAsking(b: Block): boolean {
  const { columns, rows } = tableText(b)
  return columns.filter((c) => c.trim()).length >= 2 && rows.some((r) => r.filter((c) => c.trim()).length >= 2)
}

/** The answer already known for this table: a suggestion, null for "no API holds it", undefined for "not asked yet". */
export function knownSuggestion(b: Block): TableSuggestion | null | undefined {
  return answers.get(tableKey(b))
}

/** The API that already holds this typed table's rows, if one does. Never fails: no answer is "none". */
export async function suggestFor(b: Block): Promise<TableSuggestion | undefined> {
  const key = tableKey(b)
  if (!answers.has(key)) {
    if (answers.size > 200) answers.clear()
    const { columns, rows } = tableText(b)
    try {
      answers.set(key, (await api.matchTable(columns, rows)) ?? null)
    } catch {
      return undefined
    }
  }
  return answers.get(key) ?? undefined
}
