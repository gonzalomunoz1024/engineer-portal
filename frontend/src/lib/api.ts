import type {
  ApiReference,
  Block,
  ComposeJob,
  Connection,
  Imported,
  InvokeResult,
  LearningPath,
  OldLink,
  Operation,
  Page,
  PageContent,
  PageFreshness,
  PageSummary,
  PageVersion,
  PageVersionFull,
  QuerySpec,
  ReaderPage,
  SearchHit,
  SharedBlock,
  Space,
  TableSuggestion,
  TagCount,
  Template,
  Term,
} from '../types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const j = await res.json()
      if (j?.error && typeof j.error === 'string' && res.status < 500) message = j.error
    } catch {
      /* not json */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

const get = <T>(url: string) => call<T>('GET', url)
const post = <T>(url: string, body?: unknown) => call<T>('POST', url, body ?? {})
const put = <T>(url: string, body: unknown) => call<T>('PUT', url, body)
const del = (url: string) => call<void>('DELETE', url)
const enc = encodeURIComponent

export interface SavePath {
  title: string
  summary?: string
  steps: { pageId: string; note?: string }[]
}

export const api = {
  spaces: () => get<Space[]>('/v1/spaces'),
  space: (slug: string) => get<Space>(`/v1/spaces/${enc(slug)}`),
  createSpace: (s: Partial<Space>) => post<Space>('/v1/spaces', s),
  updateSpace: (s: Space) => put<Space>(`/v1/spaces/${enc(s.id)}`, s),
  deleteSpace: (id: string) => del(`/v1/spaces/${enc(id)}`),

  pages: (spaceSlug: string) => get<PageSummary[]>(`/v1/spaces/${enc(spaceSlug)}/pages`),
  allPages: () => get<PageSummary[]>('/v1/pages'),
  read: (spaceSlug: string, pageSlug: string) =>
    get<ReaderPage>(`/v1/spaces/${enc(spaceSlug)}/pages/${enc(pageSlug)}`),
  page: (id: string) => get<Page>(`/v1/pages/${enc(id)}`),
  templates: () => get<Template[]>('/v1/templates'),
  createPage: (req: { spaceId: string; title?: string; section?: string; summary?: string; fromPageId?: string }) =>
    post<Page>('/v1/pages', req),
  saveDraft: (
    id: string,
    req: { content: PageContent; section?: string; order?: number; owner?: string; reviewBy?: string; slug?: string; tags?: string[] },
  ) => put<Page>(`/v1/pages/${enc(id)}/draft`, req),
  publish: (id: string, note?: string) => post<Page>(`/v1/pages/${enc(id)}/publish`, { note }),
  versions: (id: string) => get<PageVersion[]>(`/v1/pages/${enc(id)}/versions`),
  /** one version with the page as it was published then */
  version: (id: string, version: number) => get<PageVersionFull>(`/v1/pages/${enc(id)}/versions/${version}`),
  /** the addresses that still open a page after it was renamed or moved */
  addresses: (id: string) => get<OldLink[]>(`/v1/pages/${enc(id)}/addresses`),
  movePage: (id: string, spaceId: string) => post<Page>(`/v1/pages/${enc(id)}/move`, { spaceId }),
  /** a draft's preview link, if it has one */
  previewLink: (id: string) => get<{ token: string } | undefined>(`/v1/pages/${enc(id)}/preview`),
  sharePreview: (id: string) => post<{ token: string }>(`/v1/pages/${enc(id)}/preview`),
  stopPreview: (id: string) => del(`/v1/pages/${enc(id)}/preview`),
  /** what the holder of a preview link sees: the draft as it is now */
  preview: (token: string) => get<ReaderPage>(`/v1/preview/${enc(token)}`),
  tags: () => get<TagCount[]>('/v1/tags'),

  glossary: () => get<Term[]>('/v1/glossary'),
  createTerm: (t: Partial<Term>) => post<Term>('/v1/glossary', t),
  updateTerm: (t: Term) => put<Term>(`/v1/glossary/${enc(t.id)}`, t),
  deleteTerm: (id: string) => del(`/v1/glossary/${enc(id)}`),

  paths: () => get<LearningPath[]>('/v1/paths'),
  path: (slugOrId: string) => get<LearningPath>(`/v1/paths/${enc(slugOrId)}`),
  createPath: (p: SavePath) => post<LearningPath>('/v1/paths', p),
  updatePath: (id: string, p: SavePath) => put<LearningPath>(`/v1/paths/${enc(id)}`, p),
  deletePath: (id: string) => del(`/v1/paths/${enc(id)}`),

  sharedBlocks: () => get<SharedBlock[]>('/v1/shared'),
  sharedBlock: (id: string) => get<SharedBlock>(`/v1/shared/${enc(id)}`),
  createShared: (block: Block, name?: string) => post<SharedBlock>('/v1/shared', { name, block }),
  updateShared: (id: string, block: Block, name?: string) => put<SharedBlock>(`/v1/shared/${enc(id)}`, { name, block }),
  deleteShared: (id: string) => del(`/v1/shared/${enc(id)}`),
  deletePage: (id: string) => del(`/v1/pages/${enc(id)}`),
  feedback: (id: string, helpful: boolean, comment?: string) =>
    post(`/v1/pages/${enc(id)}/feedback`, { helpful, comment }),
  search: (q: string) => get<SearchHit[]>(`/v1/search?q=${enc(q)}`),

  connections: () => get<Connection[]>('/v1/connections'),
  createConnection: (c: Partial<Connection>) => post<Connection>('/v1/connections', c),
  updateConnection: (c: Connection) => put<Connection>(`/v1/connections/${enc(c.id)}`, c),
  deleteConnection: (id: string) => del(`/v1/connections/${enc(id)}`),
  operations: (id: string) => get<Operation[]>(`/v1/connections/${enc(id)}/operations`),
  /** the API's whole reference, read from its OpenAPI document as it is now */
  reference: (id: string) => get<ApiReference>(`/v1/connections/${enc(id)}/reference`),
  testConnection: (id: string) => post<InvokeResult>(`/v1/connections/${enc(id)}/test`),

  /** authoring tools: run a request that is still being written */
  invoke: (q: QuerySpec, variables: Record<string, string>, fresh = false) =>
    post<InvokeResult>('/v1/invoke', { ...q, variables, fresh }),
  /** readers: run a published block's saved request; only the page's inputs travel */
  runBlock: (pageId: string, blockId: string, variables: Record<string, string>, fresh = false) =>
    post<InvokeResult>(`/v1/pages/${enc(pageId)}/blocks/${enc(blockId)}/run`, { variables, fresh }),
  /** readers: one read (always a GET) for a published custom HTML page */
  pageGet: (pageId: string, connection: string, path: string, params: Record<string, string>, variables: Record<string, string>) =>
    post<InvokeResult>(`/v1/pages/${enc(pageId)}/data`, { connection, path, params, variables }),

  freshness: () => get<PageFreshness[]>('/v1/freshness'),
  runFreshness: () => post<PageFreshness[]>('/v1/freshness/run'),
  pageFreshness: (id: string) => get<PageFreshness>(`/v1/pages/${enc(id)}/freshness`),
  runPageFreshness: (id: string) => post<PageFreshness>(`/v1/pages/${enc(id)}/freshness/run`),

  composerInfo: () => get<{ provider: 'devin' | 'local'; devinConfigured: boolean }>('/v1/compose'),
  compose: (req: {
    prompt: string
    spaceId: string
    connectionId?: string
    method?: string
    path?: string
    params?: Record<string, string>
    format?: 'blocks' | 'html'
  }) => post<ComposeJob>('/v1/compose', req),
  composeJob: (id: string) => get<ComposeJob>(`/v1/compose/${enc(id)}`),
  applyCompose: (id: string) => post<Page>(`/v1/compose/${enc(id)}/apply`),

  /** with the demo content loaded, a sample wiki link to try the import on */
  importInfo: () => get<{ sampleLink?: string }>('/v1/import'),
  /** a wiki page from its link, read through the connection for that site */
  importConfluence: (url: string) => post<Imported>('/v1/import/confluence', { url }),
  /** the API that already holds a typed table's rows, or nothing when none does */
  matchTable: (columns: string[], rows: string[][]) =>
    post<TableSuggestion | undefined>('/v1/import/match', { columns, rows }),
}
