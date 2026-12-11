import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { describe, dropImages, fromHtml, fromMarkdown, localImages, relink, replaceImages, type ImportedPage } from '../lib/importDoc'
import { filesFromDrop, filesFromPicker, findByPath, kindOf, normPath, resolvePath, type Dropped } from '../lib/importFiles'
import { isTypedTable } from '../lib/typedTable'
import type { Page, Space } from '../types'
import { suggestFor, worthAsking } from './tableSuggestions'
import { uploadImage } from './uploads'

const MAX_DOC_BYTES = 2_000_000
const MAX_DOCS = 40

interface Doc {
  /** the file's path among what was dropped, or the link it was read from */
  key: string
  from: 'file' | 'wiki'
  page: ImportedPage
  /** pictures of a wiki page that were, and were not, copied into the portal */
  kept?: number
  missed?: number
  /** how many of its tables one of the connected APIs already holds; undefined while that is being checked */
  live?: number
}

/**
 * "Bring a document": pages that already exist somewhere else become portal drafts. Drop
 * Markdown or HTML files (with their pictures, or a whole folder), or paste a wiki link. Text
 * stays text, tables become tables, notes become callouts, and nothing is published.
 */
export function ImportDocs({ space, onBack, onClose }: { space?: Space; onBack: () => void; onClose: () => void }) {
  const [docs, setDocs] = useState<Doc[]>([])
  const [pictures, setPictures] = useState<Map<string, File>>(new Map())
  const [skipped, setSkipped] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const [reading, setReading] = useState(false)
  const [link, setLink] = useState('')
  const [linkBusy, setLinkBusy] = useState(false)
  const [linkError, setLinkError] = useState<string>()
  const [sample, setSample] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<{ page: Page; title: string }[]>()
  const fileRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const toast = useToast()

  useEffect(() => {
    api.importInfo().then((i) => setSample(i.sampleLink)).catch(() => {})
  }, [])

  // a folder picker is not a React attribute yet, so it is set on the element
  useEffect(() => {
    folderRef.current?.setAttribute('webkitdirectory', '')
  }, [])

  const add = (incoming: Doc[]) => {
    setDocs((have) => {
      const next = [...have.filter((d) => !incoming.some((n) => n.key === d.key)), ...incoming]
      if (next.length > MAX_DOCS) toast({ text: `Only the first ${MAX_DOCS} documents were taken. Bring the rest in next.`, tone: 'error' })
      return next.slice(0, MAX_DOCS)
    })
    // each table is checked against the connected APIs in the background; the editor reuses the answers
    incoming.forEach((d) => {
      const tables = d.page.blocks.filter((b) => isTypedTable(b) && worthAsking(b)).slice(0, 6)
      Promise.all(tables.map(suggestFor)).then((found) => {
        const live = found.filter(Boolean).length
        setDocs((have) => have.map((x) => (x.key === d.key ? { ...x, live } : x)))
      })
    })
  }

  const take = async (dropped: Dropped[]) => {
    if (dropped.length === 0) return
    setReading(true)
    const found: Doc[] = []
    const pics = new Map<string, File>()
    const left: string[] = []
    for (const { file, path } of dropped) {
      const kind = kindOf(file.name, file.type)
      if (kind === 'image') pics.set(normPath(path), file)
      else if (kind === 'other' || file.size > MAX_DOC_BYTES) left.push(file.name)
      else {
        const text = await file.text()
        const page = kind === 'markdown' ? fromMarkdown(text, path) : fromHtml(text, path)
        if (page.blocks.length > 0) found.push({ key: path, from: 'file', page })
        else left.push(file.name)
      }
    }
    setPictures((have) => new Map([...have, ...pics]))
    setSkipped(left)
    add(found)
    setReading(false)
    if (found.length === 0 && pics.size === 0)
      toast({ text: 'Nothing there the portal can read. Drop Markdown (.md) or HTML files.', tone: 'error' })
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    // the browser forgets what was dropped once this handler returns, so the files are collected first
    filesFromDrop(e.dataTransfer).then(take)
  }

  const bring = async (url = link) => {
    if (!url.trim() || linkBusy) return
    setLinkBusy(true)
    setLinkError(undefined)
    try {
      const got = await api.importConfluence(url.trim())
      const page = fromHtml(got.html, got.source, got.title)
      if (page.blocks.length === 0) throw new Error('That page is empty.')
      add([{ key: got.source, from: 'wiki', page, kept: got.images, missed: got.imagesMissed }])
      setLink('')
    } catch (e) {
      setLinkError((e as Error).message)
    } finally {
      setLinkBusy(false)
    }
  }

  const rename = (key: string, title: string) =>
    setDocs((have) => have.map((d) => (d.key === key ? { ...d, page: { ...d.page, title } } : d)))

  /** pictures a document shows that were not dropped with it */
  const missing = useMemo(
    () => new Map(docs.map((d) => [d.key, d.from === 'file' ? localImages(d.page).filter((src) => !findByPath(pictures, d.key, src)) : []])),
    [docs, pictures],
  )

  const create = async () => {
    if (!space || docs.length === 0 || busy) return
    setBusy(true)
    try {
      const pages = docs.map((d) => structuredClone(d.page))
      // pictures first, each uploaded once however many documents show it
      const stored = new Map<File, string>()
      for (const [i, d] of docs.entries()) {
        if (d.from !== 'file') continue
        const moved: Record<string, string> = {}
        const gone: string[] = []
        for (const src of localImages(pages[i])) {
          const file = findByPath(pictures, d.key, src)
          if (!file) {
            gone.push(src)
            continue
          }
          if (!stored.has(file)) stored.set(file, await uploadImage(file))
          moved[src] = stored.get(file)!
        }
        replaceImages(pages[i], moved)
        dropImages(pages[i], gone)
      }
      const created: Page[] = []
      for (const p of pages) created.push(await api.createPage({ spaceId: space.id, title: p.title.trim() || 'Untitled page', summary: p.summary }))
      // links from one of these documents to another now point at the new pages
      const byPath = new Map(docs.map((d, i) => [normPath(d.key), created[i]]))
      docs.forEach((d, i) => {
        if (d.from === 'file') relink(pages[i], (href) => {
          const to = byPath.get(resolvePath(d.key, href))
          return to ? `/s/${space.slug}/${to.slug}` : undefined
        })
      })
      const saved = await Promise.all(created.map((p, i) =>
        api.saveDraft(p.id, { content: { ...p.draft, title: pages[i].title.trim() || 'Untitled page', summary: pages[i].summary, blocks: pages[i].blocks } })))
      if (saved.length === 1) {
        onClose()
        navigate(`/edit/${saved[0].id}`)
      } else {
        setMade(saved.map((page, i) => ({ page, title: pages[i].title })))
      }
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  if (made)
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-6 py-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-healthy text-white"><Icon name="check" size={18} strokeWidth={2.4} /></span>
            <div>
              <div className="text-body font-semibold">{made.length} draft pages are in {space?.name}</div>
              <div className="text-footnote text-secondary">Open each one to check it, then publish. Readers see nothing until you do.</div>
            </div>
          </div>
          <ul className="mt-5 divide-y divide-stroke-light rounded-xl border border-stroke-light">
            {made.map(({ page, title }) => (
              <li key={page.id}>
                <button onClick={() => { onClose(); navigate(`/edit/${page.id}`) }}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-surface-secondary">
                  <span className="min-w-0 truncate text-footnote font-medium">{title}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-footnote text-accent">Open <Icon name="arrow-right" size={13} /></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-end">
            <button onClick={onClose} className="btn">Done</button>
          </div>
        </div>
      </div>
    )

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false) }}
      onDrop={onDrop}
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 py-6">
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 text-footnote text-secondary hover:text-primary">
          <Icon name="arrow-left" size={14} /> Back
        </button>

        <div className={cx('flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 text-center transition',
          docs.length > 0 ? 'py-5' : 'py-9', dragging ? 'border-accent bg-accent-tint' : 'border-stroke')}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-tint text-accent"><Icon name="doc" size={18} /></span>
          <div className="text-body font-medium">{reading ? 'Reading…' : docs.length > 0 ? 'Drop more files here' : 'Drop Markdown or HTML files here'}</div>
          <div className="text-footnote text-tertiary">
            Their pictures come along, and a whole folder works too.{' '}
            <button onClick={() => fileRef.current?.click()} className="font-medium text-accent hover:underline">Choose files</button>
            {' '}or <button onClick={() => folderRef.current?.click()} className="font-medium text-accent hover:underline">a folder</button>
          </div>
          <input ref={fileRef} type="file" multiple hidden data-import-files
            accept=".md,.markdown,.mdx,.txt,.html,.htm,image/png,image/jpeg,image/gif,image/webp"
            onChange={(e) => { take(filesFromPicker(e.target.files)); e.target.value = '' }} />
          <input ref={folderRef} type="file" multiple hidden onChange={(e) => { take(filesFromPicker(e.target.files)); e.target.value = '' }} />
        </div>

        <div className="mt-5">
          <label htmlFor="wiki-link" className="text-footnote font-medium">Or paste a Confluence link</label>
          <form className="mt-1.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); bring() }}>
            <input id="wiki-link" value={link} onChange={(e) => { setLink(e.target.value); setLinkError(undefined) }}
              placeholder="https://your-company.atlassian.net/wiki/spaces/…/pages/…" className="field min-w-0 flex-1" />
            <button type="submit" disabled={!link.trim() || linkBusy} className="btn shrink-0">{linkBusy ? 'Reading…' : 'Bring it in'}</button>
          </form>
          {linkError && (
            <div className="animate-fade-in mt-2 flex items-start gap-2 rounded-lg bg-warning-tint px-3 py-2.5 text-footnote text-warning" role="alert">
              <Icon name="warning" size={15} className="mt-0.5 shrink-0" />
              <span className="min-w-0 flex-1">
                {linkError}{' '}
                {/no connection/i.test(linkError) && (
                  <button onClick={() => { onClose(); navigate('/hub?tab=connections') }} className="font-medium underline">Open Connections</button>
                )}
              </span>
            </div>
          )}
          {sample && !docs.some((d) => d.from === 'wiki') && !linkError && (
            <p className="mt-2 text-caption text-tertiary">
              No wiki at hand?{' '}
              <button onClick={() => { setLink(sample); bring(sample) }} className="font-medium text-accent hover:underline">Try the demo wiki page</button>
              {' '}(<a href={sample} target="_blank" rel="noreferrer" className="hover:underline">see it first</a>).
            </p>
          )}
        </div>

        {skipped.length > 0 && (
          <p className="mt-4 text-caption text-tertiary">
            Left out, because the portal can not read {skipped.length === 1 ? 'it' : 'them'}: {skipped.slice(0, 4).join(', ')}{skipped.length > 4 ? ` and ${skipped.length - 4} more` : ''}.
          </p>
        )}

        {docs.length > 0 && (
          <div className="mt-7">
            <h3 className="text-footnote font-semibold">Ready to bring in</h3>
            <ul className="mt-2 space-y-2">
              {docs.map((d) => {
                const gone = missing.get(d.key) ?? []
                return (
                  <li key={d.key} className="animate-fade-in rounded-xl border border-stroke-light px-4 py-3" data-import-doc>
                    <div className="flex items-center gap-2">
                      <input value={d.page.title} onChange={(e) => rename(d.key, e.target.value)} aria-label="Page title" placeholder="Page title"
                        className="no-focus-ring min-w-0 flex-1 bg-transparent text-body font-semibold outline-none" />
                      <button onClick={() => setDocs((have) => have.filter((x) => x.key !== d.key))} className="rounded-full p-1 text-tertiary hover:bg-surface-secondary hover:text-primary" aria-label={`Leave out ${d.page.title}`} title="Leave out">
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                    <div className="mt-0.5 text-caption text-tertiary">{holds(d)}</div>
                    {!!d.live && (
                      <div className="mt-2 flex items-center gap-1.5 text-caption font-medium text-accent">
                        <Icon name="pulse" size={13} />
                        {d.live === 1 ? 'One table is already in a connected API. You can make it live in the editor.' : `${d.live} tables are already in a connected API. You can make them live in the editor.`}
                      </div>
                    )}
                    {gone.length > 0 && (
                      <div className="mt-2 flex items-start gap-1.5 text-caption text-warning">
                        <Icon name="warning" size={13} className="mt-0.5 shrink-0" />
                        <span>
                          {gone.length === 1 ? 'One picture is' : `${gone.length} pictures are`} missing: {gone.slice(0, 3).map(fileName).join(', ')}{gone.length > 3 ? '…' : ''}.
                          {' '}Drop {gone.length === 1 ? 'it' : 'them'} here too, or the page comes in without {gone.length === 1 ? 'it' : 'them'}.
                        </span>
                      </div>
                    )}
                    {!!d.missed && (
                      <div className="mt-2 flex items-start gap-1.5 text-caption text-warning">
                        <Icon name="warning" size={13} className="mt-0.5 shrink-0" />
                        <span>{d.missed === 1 ? 'One picture' : `${d.missed} pictures`} could not be copied and still {d.missed === 1 ? 'points' : 'point'} at the wiki.</span>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
      </div>

      {/* the one action stays in reach however long the list grows */}
      {docs.length > 0 && (
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-stroke-light px-6 py-3">
          <span className="text-caption text-tertiary">{space ? `Into ${space.name}, as ${docs.length === 1 ? 'a draft' : 'drafts'}. Nothing is published.` : 'Choose a product above.'}</span>
          <button onClick={create} disabled={busy || !space} className="btn btn-primary">
            {busy ? 'Creating…' : docs.length === 1 ? 'Create draft page' : `Create ${docs.length} draft pages`}
          </button>
        </div>
      )}
    </div>
  )
}

const fileName = (path: string) => decodeURIComponent(path.split(/[?#]/)[0].split('/').pop() ?? path)
const count = (n: number, one: string, many = `${one}s`) => (n === 0 ? '' : `${n} ${n === 1 ? one : many}`)

/** One line on what a document holds, so there are no surprises in the editor. */
function holds(d: Doc): string {
  const p = describe(d.page)
  const parts = [count(p.sections, 'section'), count(p.tables, 'table'), count(p.pictures, 'picture'), count(p.callouts, 'callout')].filter(Boolean)
  const where = d.from === 'wiki' ? 'From the wiki' : d.key
  return `${where} · ${parts.join(' · ') || 'text'}`
}
