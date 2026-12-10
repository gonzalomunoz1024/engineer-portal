import type { IconName } from '../components/ui/Icons'
import type { ViewType } from '../types'

/**
 * The view catalog: a small set of well designed primitives that data fills. Pages grow in the
 * UI; this list grows in code, rarely. Mirrored for Devin in backend ViewCatalog.java.
 */
export interface Slot {
  key: string
  label: string
  required?: boolean
  hint?: string
}

export interface ViewSpec {
  type: ViewType
  label: string
  description: string
  icon: IconName
  /** what the transform output should look like */
  expects: 'array' | 'object' | 'string' | 'any'
  /** bindable slots (options.bind[key] = field path) */
  slots: Slot[]
  /** needs a query to make sense */
  live: boolean
}

export const CATALOG: ViewSpec[] = [
  { type: 'prose', label: 'Text', description: 'Markdown. With an API, {{data.field}} inserts live values.', icon: 'doc', expects: 'any', slots: [], live: false },
  { type: 'callout', label: 'Callout', description: 'A highlighted note: info, success, warning or critical.', icon: 'info', expects: 'any', slots: [], live: false },
  { type: 'stat', label: 'Number', description: 'One big number with a label.', icon: 'gauge', expects: 'object', live: true,
    slots: [ { key: 'value', label: 'Value', required: true }, { key: 'label', label: 'Label' }, { key: 'caption', label: 'Caption' } ] },
  { type: 'table', label: 'Table', description: 'Rows and columns from a list of records.', icon: 'grid', expects: 'array', slots: [], live: true },
  { type: 'status', label: 'Status grid', description: 'Green, amber, red at a glance.', icon: 'heart-pulse', expects: 'array', live: true,
    slots: [ { key: 'name', label: 'Name', required: true }, { key: 'status', label: 'Status', required: true }, { key: 'detail', label: 'Detail' } ] },
  { type: 'timeline', label: 'Timeline', description: 'Dated items, with today marked.', icon: 'clock', expects: 'array', live: true,
    slots: [ { key: 'date', label: 'Date', required: true }, { key: 'title', label: 'Title', required: true }, { key: 'detail', label: 'Detail' }, { key: 'kind', label: 'Tag' } ] },
  { type: 'chart', label: 'Chart', description: 'A line or bars over a series.', icon: 'pulse', expects: 'array', live: true,
    slots: [ { key: 'x', label: 'X axis', required: true }, { key: 'y', label: 'Value', required: true }, { key: 'y2', label: 'Second value' } ] },
  { type: 'list', label: 'List', description: 'A clean list with a title and subtitle.', icon: 'doc', expects: 'array', live: true,
    slots: [ { key: 'title', label: 'Title', required: true }, { key: 'subtitle', label: 'Subtitle' }, { key: 'meta', label: 'Right side' } ] },
  { type: 'keyvalue', label: 'Details', description: 'Every field of one record as label and value.', icon: 'grid', expects: 'object', slots: [], live: true },
  { type: 'code', label: 'Code', description: 'Source, config or a sample request.', icon: 'command', expects: 'string', slots: [], live: true },
  { type: 'html', label: 'HTML', description: 'A page or widget built by an AI agent from the portal skill, or by hand. Runs in a safe frame and reads live data through portal.get.', icon: 'layers', expects: 'any', slots: [], live: false },
  { type: 'terminal', label: 'Terminal', description: 'Commands readers copy and run in their own terminal, filled in with their inputs, with the output to expect.', icon: 'command', expects: 'any', slots: [], live: false },
  { type: 'apicall', label: 'Try it', description: 'One API call a reader sends with a button, step by step. Can save values from the response for the next steps.', icon: 'play', expects: 'any', slots: [], live: false },
  { type: 'json', label: 'JSON', description: 'The data as a tree. A last resort.', icon: 'command', expects: 'any', slots: [], live: true },
]

export const VIEW: Record<ViewType, ViewSpec> = Object.fromEntries(CATALOG.map((v) => [v.type, v])) as Record<
  ViewType,
  ViewSpec
>
