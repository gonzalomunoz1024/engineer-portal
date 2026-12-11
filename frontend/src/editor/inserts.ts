import type { IconName } from '../components/ui/Icons'
import { typedTable } from '../lib/typedTable'
import type { Block, ViewType } from '../types'

export interface Insert {
  key: string
  label: string
  hint: string
  icon: IconName
  group: 'write' | 'live'
  /** what the new block starts as; live blocks get connected in the side panel */
  make: () => Omit<Block, 'id'>
  /** asks for an image first */
  image?: boolean
  /** an empty text block that opens already formatted, so the first keystroke lands in a list */
  startAs?: StartAs
}

export type StartAs = 'orderedList' | 'bulletList' | 'divider'

/** `menu` is what the + menu calls it when that differs from the title the new block starts with. */
const live = (type: ViewType, label: string, hint: string, icon: IconName, menu = label): Insert => ({
  key: type,
  label: menu,
  hint,
  icon,
  group: 'live',
  make: () => ({ type, title: label, options: { bind: {} } }),
})

const blankTable = (): Omit<Block, 'id'> => {
  const { id: _id, ...table } = typedTable(['', '', ''], [['', '', ''], ['', '', '']])
  return table
}

/** Everything the + menu offers, in the order people reach for them. */
export const INSERTS: Insert[] = [
  { key: 'text', label: 'Text', hint: 'Paragraphs, links and formatting', icon: 'doc', group: 'write', make: () => ({ type: 'prose', markdown: '' }) },
  { key: 'heading', label: 'Heading', hint: 'Start a new section', icon: 'heading', group: 'write', make: () => ({ type: 'prose', markdown: '## ' }) },
  { key: 'steps', label: 'Numbered steps', hint: 'A how-to, one step per line', icon: 'list-ordered', group: 'write', startAs: 'orderedList', make: () => ({ type: 'prose', markdown: '' }) },
  { key: 'list', label: 'Bulleted list', hint: 'Points in any order', icon: 'list', group: 'write', startAs: 'bulletList', make: () => ({ type: 'prose', markdown: '' }) },
  { key: 'image', label: 'Image or screenshot', hint: 'Upload, or drop a file on the page', icon: 'image', group: 'write', image: true, make: () => ({ type: 'prose', markdown: '' }) },
  { key: 'callout', label: 'Callout', hint: 'A tip, a warning, or a note', icon: 'info', group: 'write', make: () => ({ type: 'callout', markdown: '', options: { tone: 'info' } }) },
  { key: 'typed-table', label: 'Table', hint: 'Rows and columns you type', icon: 'grid', group: 'write', make: blankTable },
  { key: 'diagram', label: 'Diagram', hint: 'A flow, a sequence or a timeline, drawn from text', icon: 'diagram', group: 'write', make: () => ({ type: 'diagram', markdown: '' }) },
  { key: 'shared', label: 'Shared block', hint: 'One written once and shown on many pages', icon: 'repeat', group: 'write', make: () => ({ type: 'shared', options: {} }) },
  { key: 'html', label: 'HTML', hint: 'A page or widget from an AI agent', icon: 'layers', group: 'write', make: () => ({ type: 'html', markdown: '' }) },
  { key: 'terminal', label: 'Terminal commands', hint: 'Commands readers copy and run, step by step', icon: 'command', group: 'write',
    make: () => ({ type: 'terminal', markdown: '# What this command does\n', options: {} }) },
  { key: 'divider', label: 'Divider', hint: 'A quiet line between parts', icon: 'minus', group: 'write', startAs: 'divider', make: () => ({ type: 'prose', markdown: '' }) },
  live('table', 'Table', 'Rows from an API, always current', 'grid', 'Live table'),
  live('status', 'Status grid', 'Green, amber and red at a glance', 'heart-pulse'),
  live('stat', 'Number', 'One big live number', 'gauge'),
  live('chart', 'Chart', 'A line or bars over time', 'pulse'),
  live('timeline', 'Timeline', 'Dated items, today marked', 'clock'),
  live('list', 'Live list', 'Names with a subtitle', 'list'),
  live('keyvalue', 'Details', 'Every field of one record', 'sliders'),
  live('code', 'Live code', 'Source or config from an API', 'command'),
  { key: 'apiref', label: 'API reference', hint: 'Every operation of an API, from its OpenAPI file', icon: 'code', group: 'live', make: () => ({ type: 'apiref', options: {} }) },
  { key: 'apicall', label: 'Try-it API call', hint: 'Readers press Send and see the response', icon: 'play', group: 'live',
    make: () => ({ type: 'apicall', query: { connectionId: '', method: 'GET', path: '', params: {} }, options: {} }) },
]

/** Blocks a person writes in place. Everything else is a live view configured in the side panel. */
export const isText = (b: Block) => (b.type === 'prose' || b.type === 'callout') && !b.query
