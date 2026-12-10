import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icons'
import { Modal } from '../components/ui/Overlay'
import { cx } from '../lib/cx'
import { HtmlFrame, htmlTitle } from '../views/HtmlFrame'

export const SKILL_PATH = '/v1/agent/skill'
export const skillUrl = () => `${window.location.origin}${SKILL_PATH}`

const MAX_BYTES = 1_000_000

/**
 * "Build with an AI agent": two steps, nothing else to learn.
 * 1. Give your agent the skill (download it, or copy a ready prompt that links to it).
 * 2. Drop the HTML file it hands back. The portal previews it, then makes it a page or a block.
 */
export function AgentKit({ onUse, useLabel, onBack }: {
  /** called with the agent's HTML and the title it suggested */
  onUse: (html: string, title: string) => Promise<void> | void
  useLabel: string
  onBack?: () => void
}) {
  const [what, setWhat] = useState('')
  const [html, setHtml] = useState('')
  const [title, setTitle] = useState('')
  const [pasting, setPasting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const toast = useToast()

  const prompt = `Read the Engineer Portal skill at ${skillUrl()} and follow it. Build a portal page that ${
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
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 py-6">
        {onBack && (
          <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 text-footnote text-secondary hover:text-primary">
            <Icon name="arrow-left" size={14} /> All templates
          </button>
        )}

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
            <div className="animate-fade-in">
              <label className="block text-caption font-medium text-tertiary">Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this page" className="field mt-1 w-full" />
              <div className="mt-3 max-h-[46vh] overflow-y-auto rounded-xl border border-stroke-light p-5">
                <HtmlFrame html={html} vars={{}} title={title} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button onClick={use} disabled={busy} className="btn btn-primary">{busy ? 'Working…' : useLabel}</button>
                <button onClick={() => { setHtml(''); setTitle('') }} className="btn">Choose another file</button>
                <span className="ml-auto text-caption text-tertiary">Runs in a safe frame. It can read live data, never change it.</span>
              </div>
            </div>
          )}
        </Step>
      </div>
    </div>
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
export function AgentModal({ onClose, onUse }: { onClose: () => void; onUse: (html: string, title: string) => void }) {
  // portaled: the side panel animates with a transform, which would trap a fixed overlay inside it
  return createPortal(
    <Modal onClose={onClose} width="max-w-3xl" panelClassName="max-h-[86vh]">
      <div className="flex items-start justify-between gap-4 border-b border-stroke-light px-6 pt-5 pb-4">
        <div>
          <h2 className="text-title3 font-semibold">Build with an AI agent</h2>
          <p className="mt-0.5 text-footnote text-tertiary">Your agent writes the HTML. The portal gives it the look and the live APIs.</p>
        </div>
        <button onClick={onClose} className="rounded-full p-1.5 text-tertiary hover:bg-surface-secondary" aria-label="Close"><Icon name="close" size={16} /></button>
      </div>
      <AgentKit useLabel="Add to this page" onUse={(h, t) => { onUse(h, t); onClose() }} />
    </Modal>,
    document.body,
  )
}
