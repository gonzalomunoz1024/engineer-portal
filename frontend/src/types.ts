/** Shapes shared with the backend (see backend/src/main/java/com/engineerportal). */

export interface Space {
  id: string
  slug: string
  name: string
  tagline?: string
  icon?: string
  accent?: string
  order: number
  landingPageId?: string
  /** always product now; older data may say role or team */
  kind?: string
  /** the team that owns the product */
  owner?: string
}

export interface QuerySpec {
  connectionId: string
  method: string
  path: string
  params?: Record<string, string>
  headers?: Record<string, string>
  body?: unknown
  cacheTtlSeconds?: number
}

export type ViewType =
  | 'prose'
  | 'callout'
  | 'stat'
  | 'table'
  | 'list'
  | 'status'
  | 'timeline'
  | 'chart'
  | 'keyvalue'
  | 'code'
  | 'json'
  | 'html'
  | 'terminal'
  | 'apicall'

export interface Column {
  field: string
  label: string
}

export interface BlockOptions {
  bind?: Record<string, string>
  columns?: Column[]
  [key: string]: unknown
}

export interface Block {
  id: string
  type: ViewType
  title?: string
  markdown?: string
  query?: QuerySpec
  transform?: string
  options?: BlockOptions
}

export interface Variable {
  name: string
  label?: string
  defaultValue?: string
}

export interface PageContent {
  title: string
  summary?: string
  variables: Variable[]
  blocks: Block[]
}

export interface Page {
  id: string
  spaceId: string
  slug: string
  section?: string
  order: number
  owner?: string
  reviewBy?: string
  draft: PageContent
  published?: PageContent
  version: number
  updatedAt?: string
  publishedAt?: string
  views: number
}

export interface PageSummary {
  id: string
  spaceId: string
  slug: string
  title: string
  summary?: string
  section?: string
  order: number
  published: boolean
  unpublishedChanges: boolean
  version: number
  updatedAt?: string
  owner?: string
  reviewBy?: string
  views: number
}

export interface ReaderPage {
  space: Space
  page: PageSummary
  content: PageContent
}

export interface PageVersion {
  id: string
  pageId: string
  version: number
  note: string
  publishedAt: string
}

export interface Connection {
  id: string
  name: string
  description?: string
  baseUrl: string
  headers?: Record<string, string>
  secretEnv?: string
  authHeader?: string
  authScheme?: string
  openApiPath?: string
}

export interface Operation {
  method: string
  path: string
  summary?: string
  tag: string
  params: { name: string; in: string; required: boolean; description?: string }[]
}

export interface InvokeResult {
  ok: boolean
  status: number
  durationMs: number
  fetchedAt: string
  cached: boolean
  url: string
  connectionName: string
  body: unknown
  error?: string
}

export type CheckStatus = 'OK' | 'CHANGED' | 'BROKEN' | 'ERROR'

export interface BlockCheck {
  id: string
  pageId: string
  blockId: string
  blockTitle?: string
  viewType: string
  status: CheckStatus
  message: string
  missing: string[]
  changed: string[]
  brokenFields: string[]
  checkedAt?: string
  baselineAt?: string
  httpStatus: number
}

export interface PageFreshness {
  pageId: string
  spaceId: string
  spaceSlug: string
  pageSlug: string
  title: string
  owner?: string
  score: number
  level: 'good' | 'warning' | 'critical'
  blocks: BlockCheck[]
  reviewBy?: string
  reviewState: 'ok' | 'soon' | 'overdue' | 'unset'
  helpful: number
  feedbackTotal: number
  views: number
  checkedAt?: string
  issues: string[]
}

export interface SearchHit {
  kind: 'space' | 'page'
  id: string
  title: string
  subtitle?: string
  spaceSlug: string
  pageSlug?: string
  /** the words around the match, when it was in the page's text */
  snippet?: string
}

export interface ComposeJob {
  id: string
  provider: 'devin' | 'local'
  status: 'RUNNING' | 'READY' | 'FAILED'
  sessionId?: string
  sessionUrl?: string
  devinStatus?: string
  draft?: PageContent
  error?: string
  pageId?: string
  request: { prompt: string; spaceId: string; connectionId?: string; method?: string; path?: string }
}

export interface Template {
  pageId: string
  title: string
  summary?: string
  spaceName: string
  spaceIcon?: string
  capabilities: string[]
  blocks: number
}

/** A document read from a wiki link, still as HTML; the browser turns it into blocks. */
export interface Imported {
  title: string
  html: string
  source: string
  /** pictures copied into the portal */
  images: number
  /** pictures that could not be fetched and still point at the wiki */
  imagesMissed: number
}

/** How a typed table could be read from an API instead: the request, where the list is, and the field for each column. */
export interface TableSuggestion {
  connectionId: string
  connectionName: string
  method: string
  path: string
  summary?: string
  transform?: string
  columns: Column[]
  /** headings no field of the API answers to */
  unmatched: string[]
  /** how many of the table's values the API also holds */
  shared: number
}
