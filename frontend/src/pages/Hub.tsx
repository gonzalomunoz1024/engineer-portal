import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FreshnessRing } from '../components/FreshnessRing'
import { useConfirm } from '../components/Confirm'
import { useToast } from '../components/Toast'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Icon } from '../components/ui/Icons'
import { Modal, useOverlayClose } from '../components/ui/Overlay'
import { Segmented } from '../components/ui/Segmented'
import { SkeletonRows } from '../components/ui/Skeleton'
import { ACCENTS, accentTint, accentVar } from '../lib/accent'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { formatDate, timeAgo } from '../lib/data'
import type { Connection, InvokeResult, PageFreshness, PageSummary, Space } from '../types'

type Tab = 'health' | 'spaces' | 'connections'

/** Where owners keep the portal alive: page health first, then products and API connections. */
export function Hub({ onNewPage }: { onNewPage: (spaceId?: string) => void }) {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'health'
  return (
    <main className="animate-fade-in mx-auto max-w-[1040px] px-6 py-10">
      <h1 className="text-large-title font-semibold">Hub</h1>
      <p className="mt-1 text-subheadline text-secondary">Keep pages true, organize products, connect APIs.</p>
      <div className="mt-8">
        <Segmented
          value={tab}
          onChange={(t) => setParams(t === 'health' ? {} : { tab: t })}
          options={[
            { value: 'health', label: 'Health' },
            { value: 'spaces', label: 'Products' },
            { value: 'connections', label: 'Connections' },
          ]}
        />
      </div>
      <div className="mt-8">
        {tab === 'health' && <Health />}
        {tab === 'spaces' && <Spaces onNewPage={onNewPage} />}
        {tab === 'connections' && <Connections />}
      </div>
    </main>
  )
}

// ---- Health: feature 2 made visible ---------------------------------------------------------

function Health() {
  const [rows, setRows] = useState<PageFreshness[] | null>(null)
  const [running, setRunning] = useState(false)
  const [showFine, setShowFine] = useState(false)
  const toast = useToast()
  useEffect(() => {
    api.freshness().then(setRows).catch(() => setRows([]))
  }, [])

  const runNow = async () => {
    setRunning(true)
    try {
      setRows(await api.runFreshness())
      toast({ text: 'Every live view was checked just now', tone: 'ok' })
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setRunning(false)
    }
  }

  if (!rows) return <SkeletonRows n={4} />
  const broken = rows.filter((r) => r.blocks.some((b) => b.status === 'BROKEN' || b.status === 'ERROR')).length
  const overdue = rows.filter((r) => r.reviewState === 'overdue').length
  const healthy = rows.filter((r) => r.issues.length === 0).length
  const lastCheck = rows.map((r) => r.checkedAt).filter(Boolean).sort().pop()
  // what needs someone comes first; healthy pages stay out of the way until asked for
  const attention = rows.filter((r) => r.issues.length > 0)
  const fine = rows.filter((r) => r.issues.length === 0)

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        <Tile n={healthy} label="pages need nothing" tone="ok" />
        <Tile n={broken} label={broken === 1 ? 'page has a broken view' : 'pages have broken views'} tone={broken ? 'error' : 'muted'} />
        <Tile n={overdue} label={overdue === 1 ? 'page is past its review date' : 'pages are past their review date'} tone={overdue ? 'warning' : 'muted'} />
      </div>
      <div className="mt-8 mb-3 flex items-center justify-between">
        <span className="text-footnote text-tertiary">
          {lastCheck ? `Checked ${timeAgo(lastCheck)} · the guardian re-checks on a schedule` : 'Not checked yet'}
        </span>
        <Button size="sm" onClick={runNow} disabled={running}>
          <Icon name="refresh" size={14} className={running ? 'animate-spin' : ''} /> {running ? 'Checking…' : 'Check now'}
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="heart-pulse" title="No published pages yet" />
      ) : (
        <>
          {attention.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl bg-surface-secondary px-5 py-4 text-footnote text-secondary">
              <Icon name="check" size={16} className="text-healthy" />
              Nothing needs you. Every live view matches what was published.
            </div>
          ) : (
            <div className="divide-y divide-stroke-light rounded-xl border border-stroke-light">
              {attention.map((r) => <HealthRow key={r.pageId} r={r} />)}
            </div>
          )}
          {fine.length > 0 && (
            <div className="mt-6">
              <button onClick={() => setShowFine((v) => !v)} aria-expanded={showFine}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-footnote text-secondary hover:bg-surface-secondary hover:text-primary">
                <Icon name={showFine ? 'chevron-up' : 'chevron-down'} size={13} />
                {showFine ? 'Hide' : 'Show'} the {fine.length} {fine.length === 1 ? 'page that needs' : 'pages that need'} nothing
              </button>
              {showFine && (
                <div className="animate-fade-in mt-3 divide-y divide-stroke-light rounded-xl border border-stroke-light">
                  {fine.map((r) => <HealthRow key={r.pageId} r={r} />)}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** One page's health: its ring, what is wrong in plain words, and the one button that fixes it. */
function HealthRow({ r }: { r: PageFreshness }) {
  const bad = r.blocks.find((b) => b.status === 'BROKEN' || b.status === 'ERROR')
  return (
    <div className="flex items-start gap-4 px-5 py-4">
      <div className="pt-0.5">
        <FreshnessRing score={r.score} level={r.level} size={28} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <Link to={`/s/${r.spaceSlug}/${r.pageSlug}`} className="truncate text-[15px] font-medium hover:underline">
            {r.title}
          </Link>
          <span className="text-caption text-tertiary tabular-nums">{r.score}</span>
        </div>
        {r.issues.length === 0 ? (
          <div className="mt-0.5 text-footnote text-tertiary">
            Every view works{r.reviewBy ? ` · review by ${formatDate(r.reviewBy)}` : ''}
          </div>
        ) : (
          <ul className="mt-1 space-y-0.5">
            {r.issues.slice(0, 3).map((i) => (
              <li key={i} className="text-footnote text-secondary">{i}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3 text-footnote">
        {r.owner && <span className="hidden text-tertiary sm:inline">{r.owner}</span>}
        <Link
          to={`/edit/${r.pageId}${bad ? `?block=${bad.blockId}` : ''}`}
          className={cx('rounded-full px-3 py-1 font-medium text-accent', r.issues.length ? 'bg-accent-tint hover:brightness-95' : 'hover:bg-accent-tint')}
        >
          {r.issues.length ? 'Fix it' : 'Open'}
        </Link>
      </div>
    </div>
  )
}

function Tile({ n, label, tone }: { n: number; label: string; tone: 'ok' | 'warning' | 'error' | 'muted' }) {
  const color = { ok: 'var(--color-healthy)', warning: 'var(--color-warning)', error: 'var(--color-critical)', muted: 'var(--color-text-primary)' }[tone]
  return (
    <div className="rounded-xl bg-surface-secondary px-5 py-4">
      <div className="text-[32px] leading-none font-semibold tabular-nums" style={{ color }}>{n}</div>
      <div className="mt-1.5 text-footnote text-secondary">{label}</div>
    </div>
  )
}

// ---- Spaces ---------------------------------------------------------------------------------

function Spaces({ onNewPage }: { onNewPage: (spaceId?: string) => void }) {
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [pages, setPages] = useState<PageSummary[]>([])
  const [editing, setEditing] = useState<Partial<Space> | null>(null)
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const load = useCallback(() => {
    api.spaces().then(setSpaces)
    api.allPages().then(setPages)
  }, [])
  useEffect(load, [load])

  const newPage = (spaceId: string) => onNewPage(spaceId)
  const removePage = async (p: PageSummary) => {
    if (!(await confirm({ title: `Delete “${p.title}”?`, message: 'Readers lose it at once, along with its history.', action: 'Delete page' }))) return
    await api.deletePage(p.id)
    toast({ text: 'Page deleted', tone: 'ok' })
    load()
  }

  if (!spaces) return <SkeletonRows n={4} />
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ accent: 'blue', order: spaces.length + 1 })}>
          <Icon name="plus" size={15} /> New product
        </Button>
      </div>
      {spaces.map((s) => {
        const mine = pages.filter((p) => p.spaceId === s.id).sort((a, b) => (a.section ?? '').localeCompare(b.section ?? '') || a.order - b.order)
        return (
          <section key={s.id} className="rounded-xl border border-stroke-light">
            <div className="flex items-center gap-3 border-b border-stroke-light px-5 py-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md" style={{ background: accentTint(s.accent), color: accentVar(s.accent) }}>
                {s.icon || s.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <Link to={`/s/${s.slug}`} className="text-[15px] font-semibold hover:underline">{s.name}</Link>
                {s.tagline && <div className="truncate text-caption text-tertiary">{s.tagline}</div>}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>Edit</Button>
              <Button size="sm" onClick={() => newPage(s.id)}><Icon name="plus" size={13} /> Page</Button>
            </div>
            {mine.length === 0 ? (
              <div className="px-5 py-4 text-footnote text-tertiary">No pages yet.</div>
            ) : (
              <ul className="divide-y divide-stroke-light">
                {mine.map((p) => (
                  <li key={p.id} className="group flex items-center gap-3 px-5 py-2.5 text-footnote">
                    <Icon name="doc" size={15} className="text-tertiary" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-[14px]">{p.title}</span>
                      {p.section && <span className="ml-2 text-tertiary">{p.section}</span>}
                      {s.landingPageId === p.id && <span className="ml-2 rounded-full bg-surface-secondary px-2 py-0.5 text-caption2 text-secondary">Landing</span>}
                    </span>
                    {!p.published ? (
                      <span className="rounded-full bg-warning-tint px-2 py-0.5 text-caption2 font-medium text-warning">Draft</span>
                    ) : p.unpublishedChanges ? (
                      <span className="rounded-full bg-accent-tint px-2 py-0.5 text-caption2 font-medium text-accent">Unpublished edits</span>
                    ) : null}
                    <span className="w-20 text-right text-tertiary tabular-nums">{p.views} views</span>
                    <Link to={`/edit/${p.id}`} className="font-medium text-accent hover:underline">Edit</Link>
                    <button onClick={() => removePage(p)} className="text-tertiary transition hover:text-critical focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100" aria-label="Delete page">
                      <Icon name="trash" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
      {editing && (
        <Modal onClose={() => setEditing(null)} width="max-w-md">
          <SpaceForm initial={editing} pages={pages.filter((p) => p.spaceId === editing.id && p.published)} onSaved={load} />
        </Modal>
      )}
    </div>
  )
}

function SpaceForm({ initial, pages, onSaved }: { initial: Partial<Space>; pages: PageSummary[]; onSaved: () => void }) {
  const close = useOverlayClose()
  const toast = useToast()
  const confirm = useConfirm()
  const [s, setS] = useState<Partial<Space>>(initial)
  const set = (k: keyof Space, v: unknown) => setS((x) => ({ ...x, [k]: v }))
  const save = async () => {
    try {
      if (s.id) await api.updateSpace(s as Space)
      else await api.createSpace(s)
      onSaved()
      close()
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    }
  }
  const remove = async () => {
    if (!s.id || !(await confirm({ title: `Delete ${s.name}?`, message: 'The product and every page in it are removed for all readers.', action: 'Delete product' }))) return
    await api.deleteSpace(s.id)
    onSaved()
    close()
  }
  return (
    <div className="space-y-4 p-6">
      <div className="text-[17px] font-semibold">{s.id ? 'Edit product' : 'New product'}</div>
      <div className="grid grid-cols-[4rem_1fr] gap-3">
        <Labeled label="Icon"><input className="field text-center text-[18px]" value={s.icon ?? ''} onChange={(e) => set('icon', e.target.value)} maxLength={4} /></Labeled>
        <Labeled label="Name"><input autoFocus className="field" value={s.name ?? ''} onChange={(e) => set('name', e.target.value)} placeholder="Guardrails" /></Labeled>
      </div>
      <Labeled label="What it does"><input className="field" value={s.tagline ?? ''} onChange={(e) => set('tagline', e.target.value)} placeholder="One line on what the product does" /></Labeled>
      <Labeled label="Owned by"><input className="field" value={s.owner ?? ''} onChange={(e) => set('owner', e.target.value)} placeholder="The team that owns it" /></Labeled>
      <Labeled label="Colour">
        <div className="flex gap-2">
          {ACCENTS.map((a) => (
            <button key={a} onClick={() => set('accent', a)} aria-label={a}
              className={cx('h-7 w-7 rounded-full transition', s.accent === a && 'ring-2 ring-offset-2 ring-offset-surface')}
              style={{ background: accentVar(a), ['--tw-ring-color' as string]: accentVar(a) }} />
          ))}
        </div>
      </Labeled>
      {s.id && (
        <Labeled label="Landing page">
          <select className="field" value={s.landingPageId ?? ''} onChange={(e) => set('landingPageId', e.target.value || undefined)}>
            <option value="">A list of the product's pages</option>
            {pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Labeled>
      )}
      <Labeled label="Order on the home page"><input type="number" className="field" value={s.order ?? 0} onChange={(e) => set('order', Number(e.target.value))} /></Labeled>
      <div className="flex items-center gap-2 pt-2">
        {s.id && <Button variant="ghost" className="text-critical" onClick={remove}>Delete</Button>}
        <div className="flex-1" />
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" onClick={save} disabled={!s.name?.trim()}>Save</Button>
      </div>
    </div>
  )
}

// ---- Connections ----------------------------------------------------------------------------

/** One click from an API's OpenAPI document to a page that lists every operation it has. */
function ReferencePage({ connection }: { connection: Connection }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [spaces, setSpaces] = useState<Space[] | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.spaces().then(setSpaces)
  }, [])
  const create = async (space: Space) => {
    setBusy(true)
    try {
      const title = `${connection.name} reference`
      const page = await api.createPage({ spaceId: space.id, title, summary: `Every operation of the ${connection.name}, read from its OpenAPI document.` })
      await api.saveDraft(page.id, {
        content: { ...page.draft, blocks: [{ id: crypto.randomUUID().slice(0, 8), type: 'apiref', options: { connectionId: connection.id } }] },
        tags: ['reference'],
      })
      navigate(`/edit/${page.id}`)
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }
  return (
    <div className="p-6" data-reference-form>
      <h2 className="text-title3 font-semibold">A reference page for {connection.name}</h2>
      <p className="mt-1 text-footnote text-secondary">
        The page lists every operation in the API's OpenAPI document and follows the document as it changes. Which product does it belong in?
      </p>
      <div className="mt-4 max-h-[50vh] space-y-1 overflow-y-auto">
        {!spaces && <SkeletonRows n={3} />}
        {spaces?.length === 0 && <p className="text-footnote text-tertiary">Add a product first, then come back.</p>}
        {spaces?.map((s) => (
          <button key={s.id} disabled={busy} data-reference-in={s.slug} onClick={() => create(s)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-surface-secondary disabled:opacity-50">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md" style={{ background: accentTint(s.accent), color: accentVar(s.accent) }}>
              {s.icon || s.name.charAt(0)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{s.name}</span>
              {s.tagline && <span className="block truncate text-caption text-tertiary">{s.tagline}</span>}
            </span>
            <Icon name="chevron-right" size={15} className="text-tertiary" />
          </button>
        ))}
      </div>
    </div>
  )
}

function Connections() {
  const [list, setList] = useState<Connection[] | null>(null)
  const [editing, setEditing] = useState<Partial<Connection> | null>(null)
  const [referenceFor, setReferenceFor] = useState<Connection | null>(null)
  const load = useCallback(() => {
    api.connections().then(setList)
  }, [])
  useEffect(load, [load])
  if (!list) return <SkeletonRows n={3} />
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="max-w-xl text-footnote text-secondary">
          A connection is an API pages can read from. Secrets stay on the server: name the environment variable that holds the key, never the key itself.
        </p>
        <Button onClick={() => setEditing({ authHeader: 'Authorization', authScheme: 'Bearer' })}>
          <Icon name="plus" size={15} /> New connection
        </Button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon="plug" title="No connections yet" message="Add the first API your pages will read from." />
      ) : (
        <div className="divide-y divide-stroke-light rounded-xl border border-stroke-light">
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-4 px-5 py-3.5">
              <Icon name="plug" size={18} className="text-tertiary" />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium">{c.name}</div>
                <div className="truncate font-mono text-caption text-tertiary">{c.baseUrl}</div>
              </div>
              {c.openApiPath && <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-caption2 text-secondary">OpenAPI</span>}
              {c.secretEnv && <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-caption2 text-secondary">Secret: {c.secretEnv}</span>}
              {c.openApiPath && <Button size="sm" variant="ghost" data-reference-page={c.id} onClick={() => setReferenceFor(c)}>Make a reference page</Button>}
              <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <Modal onClose={() => setEditing(null)} width="max-w-lg">
          <ConnectionForm initial={editing} onSaved={load} />
        </Modal>
      )}
      {referenceFor && (
        <Modal onClose={() => setReferenceFor(null)} width="max-w-md">
          <ReferencePage connection={referenceFor} />
        </Modal>
      )}
    </div>
  )
}

function ConnectionForm({ initial, onSaved }: { initial: Partial<Connection>; onSaved: () => void }) {
  const close = useOverlayClose()
  const toast = useToast()
  const confirm = useConfirm()
  const [c, setC] = useState<Partial<Connection>>(initial)
  const [headers, setHeaders] = useState(Object.entries(initial.headers ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n'))
  const [test, setTest] = useState<InvokeResult | null>(null)
  const set = (k: keyof Connection, v: string) => setC((x) => ({ ...x, [k]: v }))
  const parsedHeaders = () =>
    Object.fromEntries(
      headers.split('\n').map((l) => l.split(':')).filter((p) => p.length >= 2 && p[0].trim()).map(([k, ...v]) => [k.trim(), v.join(':').trim()]),
    )
  const save = async () => {
    try {
      const body = { ...c, headers: parsedHeaders() }
      const saved = c.id ? await api.updateConnection(body as Connection) : await api.createConnection(body)
      setC(saved)
      onSaved()
      return saved
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      return null
    }
  }
  const runTest = async () => {
    const saved = await save()
    if (saved) setTest(await api.testConnection(saved.id))
  }
  const remove = async () => {
    if (!c.id || !(await confirm({ title: `Delete ${c.name}?`, message: 'Live views that read from it will stop loading.', action: 'Delete connection' }))) return
    await api.deleteConnection(c.id)
    onSaved()
    close()
  }
  return (
    <div className="space-y-4 p-6">
      <div className="text-[17px] font-semibold">{c.id ? 'Edit connection' : 'New connection'}</div>
      <Labeled label="Name"><input autoFocus className="field" value={c.name ?? ''} onChange={(e) => set('name', e.target.value)} placeholder="Guardrails API" /></Labeled>
      <Labeled label="Base URL"><input className="field field-mono" value={c.baseUrl ?? ''} onChange={(e) => set('baseUrl', e.target.value)} placeholder="https://guardrails.internal/api" /></Labeled>
      <Labeled label="What it serves (helps Devin pick the right calls)"><input className="field" value={c.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Labeled>
      <Labeled label="OpenAPI document (path or URL)"><input className="field field-mono" value={c.openApiPath ?? ''} onChange={(e) => set('openApiPath', e.target.value)} placeholder="/openapi.json" /></Labeled>
      <div className="grid grid-cols-3 gap-3">
        <Labeled label="Secret variable"><input className="field field-mono" value={c.secretEnv ?? ''} onChange={(e) => set('secretEnv', e.target.value)} placeholder="GUARDRAILS_TOKEN" /></Labeled>
        <Labeled label="Header"><input className="field field-mono" value={c.authHeader ?? ''} onChange={(e) => set('authHeader', e.target.value)} /></Labeled>
        <Labeled label="Scheme"><input className="field field-mono" value={c.authScheme ?? ''} onChange={(e) => set('authScheme', e.target.value)} /></Labeled>
      </div>
      <Labeled label="Extra headers (one per line, Name: value)"><textarea rows={2} className="field field-mono" value={headers} onChange={(e) => setHeaders(e.target.value)} /></Labeled>
      {test && (
        <div className={cx('rounded-md px-3 py-2 text-footnote', test.ok ? 'bg-healthy-tint text-healthy' : 'bg-critical-tint text-critical')}>
          {test.ok ? `Connected · ${test.status} in ${test.durationMs} ms` : test.error}
        </div>
      )}
      <div className="flex items-center gap-2 pt-2">
        {c.id && <Button variant="ghost" className="text-critical" onClick={remove}>Delete</Button>}
        <div className="flex-1" />
        <Button onClick={runTest} disabled={!c.name || !c.baseUrl}>Test</Button>
        <Button variant="primary" onClick={async () => (await save()) && close()} disabled={!c.name || !c.baseUrl}>Save</Button>
      </div>
    </div>
  )
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-caption font-medium text-secondary">{label}</span>
      {children}
    </label>
  )
}
