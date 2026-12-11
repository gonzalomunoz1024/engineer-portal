import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Modal } from '../components/ui/Overlay'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { LiveBlock } from '../components/LiveBlock'
import { Segmented } from '../components/ui/Segmented'
import type { ComposeJob, PageContent } from '../types'
import { HtmlFrame, htmlTitle } from '../views/HtmlFrame'

export const SKILL_PATH = '/v1/agent/skill'
export const skillUrl = () => `${window.location.origin}${SKILL_PATH}`

const MAX_BYTES = 1_000_000

export type AgentPath = 'devin' | 'own'

interface UseProps {
  /** called with the agent's HTML and the title it suggested */
  onUse: (html: string, title: string) => Promise<void> | void
  useLabel: string
}

/** What Devin builds: a page of portal blocks anyone can edit, or one free-form HTML page. */
type Format = 'blocks' | 'html'

/**
 * "Build with an AI agent", two ways, one choice up front:
 * - Devin builds it: describe the page, the portal runs Devin with the skill and your APIs.
 * - Your own AI agent: copy a prompt (or the skill) into your local copilot, drop its HTML back.
 * Either way the result is previewed, then becomes a page or a block.
 */
export function AgentKit({ onUse, onUseDraft, useLabel, onBack, spaceId, initial = 'devin', choose = true }: UseProps & {
  onBack?: () => void
  /** where Devin's job is filed */
  spaceId?: string
  initial?: AgentPath
  /** false when the person already chose who builds it (the New page sheet asks once, up front) */
  choose?: boolean
  /** given when the result may be a whole page of portal blocks (a new page); absent when only HTML fits (a block) */
  onUseDraft?: (jobId: string) => Promise<void>
}) {
  const [path, setPath] = useState<AgentPath>(initial)
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 py-6">
        {onBack && (
          <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 text-footnote text-secondary hover:text-primary">
            <Icon name="arrow-left" size={14} /> Back
          </button>
        )}
        {choose && (
          <div className="mb-7 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Who builds the page">
            <PathCard active={path === 'devin'} onClick={() => setPath('devin')} icon="wand" title="Devin builds it for you"
              hint="Describe the page. The portal does the rest." />
            <PathCard active={path === 'own'} onClick={() => setPath('own')} icon="sparkle" title="Use your own AI agent"
              hint="Copilot or any agent on your computer." />
          </div>
        )}
        {path === 'devin' ? <DevinPath spaceId={spaceId} onUse={onUse} onUseDraft={onUseDraft} useLabel={useLabel} key="devin" />
          : <OwnAgent onUse={onUse} useLabel={useLabel} key="own" />}
      </div>
    </div>
  )
}

function PathCard({ active, onClick, icon, title, hint }: { active: boolean; onClick: () => void; icon: 'wand' | 'sparkle'; title: string; hint: string }) {
  return (
    <button role="radio" aria-checked={active} onClick={onClick}
      className={cx('flex items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition',
        active ? 'border-accent bg-accent-tint' : 'border-stroke-light hover:bg-surface-secondary')}>
      <span className={cx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', active ? 'bg-accent text-white' : 'bg-surface-secondary text-secondary')}>
        <Icon name={icon} size={15} />
      </span>
      <span>
        <span className="block text-footnote font-semibold">{title}</span>
        <span className="block text-caption text-tertiary">{hint}</span>
      </span>
    </button>
  )
}

/** Devin (or, with no Devin key, the portal's local drafter) builds the page from a description. */
function DevinPath({ spaceId, onUse, onUseDraft, useLabel }: UseProps & { spaceId?: string; onUseDraft?: (jobId: string) => Promise<void> }) {
  const [what, setWhat] = useState('')
  const [format, setFormat] = useState<Format>(onUseDraft ? 'blocks' : 'html')
  const [job, setJob] = useState<ComposeJob>()
  const [provider, setProvider] = useState<'devin' | 'local'>()
  const [starting, setStarting] = useState(false)
  const toast = useToast()

  useEffect(() => {
    api.composerInfo().then((i) => setProvider(i.provider)).catch(() => {})
  }, [])
  useEffect(() => {
    if (job?.status !== 'RUNNING') return
    const t = setInterval(() => api.composeJob(job.id).then(setJob).catch(() => {}), 4000)
    return () => clearInterval(t)
  }, [job?.id, job?.status])

  const start = async () => {
    if (!what.trim() || !spaceId) return
    setStarting(true)
    try {
      setJob(await api.compose({ prompt: what.trim(), spaceId, format }))
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
    } finally {
      setStarting(false)
    }
  }

  const html = job?.status === 'READY' ? job.draft?.blocks.find((b) => b.type === 'html')?.markdown ?? '' : ''
  return (
    <>
      <Step n={1} title="Describe the page" done={!!job && job.status !== 'FAILED'}>
        <textarea
          value={what}
          onChange={(e) => setWhat(e.target.value)}
          disabled={!!job && job.status !== 'FAILED'}
          rows={3}
          placeholder="For example: the health of every platform component, with the ones that need a look first"
          className="field w-full resize-none leading-relaxed"
        />
        {onUseDraft && (!job || job.status === 'FAILED') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Segmented<Format> size="sm" value={format} onChange={setFormat}
              options={[{ value: 'blocks', label: 'Portal page' }, { value: 'html', label: 'Custom HTML' }]} />
            <span className="text-caption text-tertiary">
              {format === 'blocks' ? 'Built from portal blocks. Anyone can edit it afterwards.' : 'One free-form HTML page, for a layout the blocks cannot do.'}
            </span>
          </div>
        )}
        <p className="mt-2 text-caption text-tertiary">
          {provider === 'local'
            ? 'Demo mode: no Devin key is set, so the portal drafts the page itself from your live APIs.'
            : 'Devin reads your live APIs, then builds the page. It usually takes a few minutes.'}
        </p>
        {(!job || job.status === 'FAILED') && (
          <button onClick={start} disabled={!what.trim() || starting || !spaceId} className="btn btn-primary mt-3">
            <Icon name="wand" size={14} /> {starting ? 'Starting…' : 'Build it'}
          </button>
        )}
        {job?.status === 'FAILED' && <p className="mt-2 text-footnote text-critical">{job.error}</p>}
      </Step>

      <Step n={2} title="Check it" last>
        {!job || job.status === 'FAILED' ? (
          <p className="text-footnote text-tertiary">Your page shows up here, live, before anything is published.</p>
        ) : job.status === 'RUNNING' ? (
          <div className="flex items-center gap-3 rounded-xl bg-surface-secondary px-4 py-3.5 text-footnote">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
            <span className="flex-1">Devin is building your page…</span>
            {job.sessionUrl && <a href={job.sessionUrl} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">Watch Devin work</a>}
          </div>
        ) : html || !job.draft || !onUseDraft ? (
          <Preview html={html} initialTitle={job.draft?.title ?? ''} onUse={onUse} useLabel={useLabel}
            againLabel="Describe it again" onAgain={() => setJob(undefined)} />
        ) : (
          <DraftPreview draft={job.draft} useLabel={useLabel} onUse={() => onUseDraft(job.id)} onAgain={() => setJob(undefined)} />
        )}
      </Step>
    </>
  )
}

/** A drafted page of portal blocks, running live, exactly as a reader would see it. */
function DraftPreview({ draft, onUse, useLabel, onAgain }: { draft: PageContent; onUse: () => Promise<void>; useLabel: string; onAgain: () => void }) {
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const vars = Object.fromEntries(draft.variables.map((v) => [v.name, v.defaultValue ?? '']))
  const use = async () => {
    setBusy(true)
    try {
      await onUse()
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }
  return (
    <div className="animate-fade-in">
      <div className="max-h-[46vh] overflow-y-auto rounded-xl border border-stroke-light p-6">
        <h4 className="text-title2 font-semibold tracking-tight">{draft.title}</h4>
        {draft.summary && <p className="mt-1.5 text-body text-secondary">{draft.summary}</p>}
        <div className="mt-6 space-y-8">
          {draft.blocks.map((b) => <LiveBlock key={b.id} block={b} vars={vars} bare />)}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button onClick={use} disabled={busy} className="btn btn-primary">{busy ? 'Working…' : useLabel}</button>
        <button onClick={onAgain} className="btn">Describe it again</button>
        <span className="ml-auto text-caption text-tertiary">Opens in the editor. Nothing is published yet.</span>
      </div>
    </div>
  )
}

/** The page, live, with its title; then one button to use it. */
function Preview({ html, initialTitle, onUse, useLabel, onAgain, againLabel }: UseProps & {
  html: string
  initialTitle: string
  onAgain: () => void
  againLabel: string
}) {
  const [title, setTitle] = useState(initialTitle)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const use = async () => {
    setBusy(true)
    try {
      await onUse(html, title.trim())
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' })
      setBusy(false)
    }
  }
  return (
    <div className="animate-fade-in">
      <label className="block text-caption font-medium text-tertiary">Title</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this page" className="field mt-1 w-full" />
      <div className="mt-3 max-h-[46vh] overflow-y-auto rounded-xl border border-stroke-light p-5">
        <HtmlFrame html={html} vars={{}} title={title} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button onClick={use} disabled={busy} className="btn btn-primary">{busy ? 'Working…' : useLabel}</button>
        <button onClick={onAgain} className="btn">{againLabel}</button>
        <span className="ml-auto text-caption text-tertiary">Runs in a safe frame. It reads live data, never changes it.</span>
      </div>
    </div>
  )
}

/** Your own agent: give it the skill (a prompt that links to it, or the file), drop its HTML back. */
function OwnAgent({ onUse, useLabel }: UseProps) {
  const [what, setWhat] = useState('')
  const [html, setHtml] = useState('')
  const [title, setTitle] = useState('')
  const [pasting, setPasting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const toast = useToast()

  const prompt = `Read the Engineering Portal skill at ${skillUrl()} and follow it. Build a portal page that ${
    what.trim() ? what.trim().replace(/\.$/, '') : 'shows [say what it should show]'
  }. Give me one HTML file.`

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ text: done, tone: 'ok' })
    } catch {
      toast({ text: 'Copy did not work in this browser. Select the text and copy it instead.', tone: 'error' })
    }
  }

  const take = (text: string) => {
    if (!text.trim()) return
    if (text.length > MAX_BYTES) return toast({ text: 'That file is over 1 MB. Ask your agent for a smaller page.', tone: 'error' })
    if (!/<[a-z!][\s\S]*>/i.test(text)) return toast({ text: 'That does not look like HTML.', tone: 'error' })
    setHtml(text)
    setTitle(htmlTitle(text))
    setPasting(false)
  }
  const readFile = (f?: File | null) => f && f.text().then(take)

  return (
    <>
        <Step n={1} title="Give your agent the skill" done={!!html}>
          <p className="text-footnote text-secondary">
            The skill tells any AI agent how portal pages look and which live APIs it can read. Say what the page should show and copy the prompt.
          </p>
          <input
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            placeholder="What should the page show? For example: every workflow, its owner and how many teams use it"
            className="field mt-3 w-full"
          />
          <div className="mt-2 rounded-lg bg-surface-secondary px-3.5 py-3 text-footnote leading-relaxed text-secondary">{prompt}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => copy(prompt, 'Prompt copied. Paste it into your agent.')} className="btn btn-primary">
              <Icon name="copy" size={14} /> Copy prompt
            </button>
            <a href={`${SKILL_PATH}?download=true`} download="SKILL.md" className="btn">
              <Icon name="arrow-right" size={14} className="rotate-90" /> Download skill
            </a>
            <button onClick={() => copy(skillUrl(), 'Skill link copied.')} className="btn">
              <Icon name="link" size={14} /> Copy skill link
            </button>
          </div>
        </Step>

        <Step n={2} title="Bring back the page" last>
          {!html ? (
            pasting ? (
              <div>
                <textarea
                  autoFocus
                  placeholder="Paste the HTML your agent wrote"
                  className="field h-48 w-full font-mono text-[12px]"
                  onPaste={(e) => { e.preventDefault(); take(e.clipboardData.getData('text')) }}
                  onChange={(e) => take(e.target.value)}
                />
                <button onClick={() => setPasting(false)} className="mt-2 text-footnote text-secondary hover:text-primary">Cancel</button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]) }}
                className={cx('flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-9 text-center transition',
                  dragging ? 'border-accent bg-accent-tint' : 'border-stroke')}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-tint text-accent"><Icon name="layers" size={18} /></span>
                <div className="text-body font-medium">Drop the HTML file here</div>
                <div className="text-footnote text-tertiary">
                  or <button onClick={() => fileRef.current?.click()} className="font-medium text-accent hover:underline">choose a file</button>
                  {' '}or <button onClick={() => setPasting(true)} className="font-medium text-accent hover:underline">paste it</button>
                </div>
                <input ref={fileRef} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => readFile(e.target.files?.[0])} />
              </div>
            )
          ) : (
            <Preview html={html} initialTitle={title} onUse={onUse} useLabel={useLabel}
              againLabel="Choose another file" onAgain={() => { setHtml(''); setTitle('') }} />
          )}
        </Step>
    </>
  )
}

function Step({ n, title, done, last, children }: { n: number; title: string; done?: boolean; last?: boolean; children: React.ReactNode }) {
  return (
    <section className="flex gap-4">
      <div className="flex flex-col items-center">
        <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-footnote font-semibold',
          done ? 'bg-healthy text-white' : 'bg-accent text-white')}>
          {done ? <Icon name="check" size={14} strokeWidth={2.4} /> : n}
        </span>
        {!last && <span className="my-2 w-px flex-1 bg-stroke-light" />}
      </div>
      <div className={cx('min-w-0 flex-1', !last && 'pb-8')}>
        <h3 className="mb-1.5 text-body font-semibold leading-7">{title}</h3>
        {children}
      </div>
    </section>
  )
}

/** The same two steps as a sheet, for adding HTML to a page that already exists. */
export function AgentModal({ onClose, onUse, spaceId }: { onClose: () => void; onUse: (html: string, title: string) => void; spaceId?: string }) {
  // portaled: the side panel animates with a transform, which would trap a fixed overlay inside it
  return createPortal(
    <Modal onClose={onClose} width="max-w-3xl" panelClassName="max-h-[86vh]">
      <div className="flex items-start justify-between gap-4 border-b border-stroke-light px-6 pt-5 pb-4">
        <div>
          <h2 className="text-title3 font-semibold">Build with an AI agent</h2>
          <p className="mt-0.5 text-footnote text-tertiary">Devin builds it, or your own agent does. The portal gives it the look and the live APIs.</p>
        </div>
        <button onClick={onClose} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary" aria-label="Close"><Icon name="close" size={16} /></button>
      </div>
      <AgentKit spaceId={spaceId} useLabel="Add to this page" onUse={(h, t) => { onUse(h, t); onClose() }} />
    </Modal>,
    document.body,
  )
}
