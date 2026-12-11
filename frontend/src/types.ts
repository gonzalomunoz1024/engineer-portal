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
  | 'diagram'
  | 'apiref'
  | 'shared'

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
  tags: string[]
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
  tags: string[]
}

export interface ReaderPage {
  space: Space
  page: PageSummary
  content: PageContent
  /** the shared blocks the page shows, by id */
  shared?: Record<string, Block>
}

/** One line of a page's history. */
export interface PageVersion {
  id: string
  pageId: string
  version: number
  note: string
  publishedAt: string
}

/** A version with the page as it was published then. */
export interface PageVersionFull extends PageVersion {
  content: PageContent
}

/** An address that still opens a page besides its own. */
export interface OldLink {
  spaceSlug: string
  slug: string
  since: string
}

export interface TagCount {
  tag: string
  pages: number
}

/** A word the organisation uses and what it means. */
export interface Term {
  id: string
  term: string
  aliases: string[]
  meaning: string
  /** where to read more: a portal address or a full URL */
  link?: string
  updatedAt?: string
}

export interface PathStep {
  pageId: string
  title: string
  summary?: string
  spaceName: string
  spaceSlug: string
  slug: string
  note?: string
  minutes: number
  /** false while the page is still a draft: readers cannot open the step yet */
  published: boolean
}

/** Pages to read in order, such as what a new joiner works through. */
export interface LearningPath {
  id: string
  slug: string
  title: string
  summary?: string
  steps: PathStep[]
  minutes: number
  updatedAt?: string
}

/** A block written once and shown on many pages. */
export interface SharedBlock {
  id: string
  name: string
  block: Block
  updatedAt?: string
  usedOn: { pageId: string; title: string; spaceSlug: string; slug: string; published: boolean }[]
}

/** A parameter, or one field of a body (then `name` is its path and `in` is empty). */
export interface ApiField {
  name: string
  in?: string
  type?: string
  required: boolean
  description?: string
  example?: unknown
}

export interface ApiOperation {
  id: string
  method: string
  path: string
  summary?: string
  description?: string
  deprecated: boolean
  params: ApiField[]
  request?: { contentType: string; required: boolean; description?: string; fields: ApiField[]; example?: unknown }
  responses: { status: string; description?: string; fields: ApiField[]; example?: unknown }[]
}

/** An API's reference, read from its OpenAPI document. */
export interface ApiReference {
  title?: string
  version?: string
  description?: string
  groups: { name: string; description?: string; operations: ApiOperation[] }[]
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
