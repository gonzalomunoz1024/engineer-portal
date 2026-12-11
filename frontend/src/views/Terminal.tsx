import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { cx } from '../lib/cx'
import type { Block } from '../types'

/**
 * The terminal playground: commands a reader copies and runs in their own terminal.
 *
 * block.markdown holds the script: one command per line, a trailing backslash continues a command,
 * and lines starting with "#" are notes shown between commands. {{name}} fills in the page's reader
 * inputs (a namespace, a region), so what readers copy is already right for them.
 *
 * options.output   what the reader should see when it worked
 * options.variants [{ label, script }] for per-platform versions (macOS, Linux, Windows)
 * options.shell    bash (default) or powershell, for the prompt
 */

const TOKEN = /\{\{\s*(?:vars\.)?([\w-]+)\s*\}\}/g

export const fill = (text: string, vars: Record<string, string>) =>
  text.replace(TOKEN, (_, name: string) => (vars[name] ? vars[name] : `<${name}>`))

interface Line {
  kind: 'note' | 'command'
  text: string
}

/** Notes and commands, with backslash continuations joined into one command. */
export function parseScript(script: string): Line[] {
  const out: Line[] = []
  let buf: string[] = []
  for (const raw of script.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    if (!buf.length && !line.trim()) continue
    if (!buf.length && line.trimStart().startsWith('#')) {
      out.push({ kind: 'note', text: line.trimStart().replace(/^#\s?/, '') })
      continue
    }
    buf.push(line)
    if (!line.endsWith('\\')) {
      out.push({ kind: 'command', text: buf.join('\n') })
      buf = []
    }
  }
  if (buf.length) out.push({ kind: 'command', text: buf.join('\n') })
  return out
}

/** Done ticks are the reader's own, kept in this browser per page. */
const doneKey = (blockId: string) => `primer:${window.location.pathname}:${blockId}`
export const PRIMER_EVENT = 'primer-progress'

export function isDone(blockId: string) {
  try {
    return localStorage.getItem(doneKey(blockId)) === '1'
  } catch {
    return false
  }
}

function setDone(blockId: string, done: boolean) {
  try {
    if (done) localStorage.setItem(doneKey(blockId), '1')
    else localStorage.removeItem(doneKey(blockId))
  } catch {
    /* private mode: the tick still shows for this visit */
  }
  window.dispatchEvent(new Event(PRIMER_EVENT))
}

export function Terminal({ block, vars }: { block: Block; vars: Record<string, string> }) {
  const variants = (block.options?.variants as { label: string; script: string }[] | undefined) ?? []
  const [tab, setTab] = useState(0)
  const script = variants.length ? variants[Math.min(tab, variants.length - 1)].script : block.markdown ?? ''
  const lines = useMemo(() => parseScript(script), [script])
  const commands = lines.filter((l) => l.kind === 'command').map((l) => fill(l.text, vars))
  const output = block.options?.output as string | undefined
  const prompt = block.options?.shell === 'powershell' ? 'PS>' : '$'
  const [copied, setCopied] = useState<number | 'all' | null>(null)
  const [done, setDoneState] = useState(() => isDone(block.id))

  useEffect(() => {
    const sync = () => setDoneState(isDone(block.id))
    window.addEventListener(PRIMER_EVENT, sync)
    return () => window.removeEventListener(PRIMER_EVENT, sync)
  }, [block.id])

  const copy = async (text: string, which: number | 'all') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(which)
      setTimeout(() => setCopied((c) => (c === which ? null : c)), 1400)
    } catch {
      /* the reader can still select the text */
    }
  }

  let n = -1
  return (
    <div className="overflow-hidden rounded-xl bg-[#1d1d1f] text-[#f5f5f7] shadow-card">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <Icon name="command" size={14} className="text-white/50" />
        {variants.length > 0 ? (
          <div className="flex gap-1" role="tablist">
            {variants.map((v, i) => (
              <button key={v.label} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
                className={cx('rounded-full px-2.5 py-0.5 text-caption transition', tab === i ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white')}>
                {v.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-caption text-white/55">Run in your terminal</span>
        )}
        <div className="flex-1" />
        {commands.length > 1 && (
          <button onClick={() => copy(commands.join('\n'), 'all')} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption text-white/70 hover:bg-white/10 hover:text-white">
            <Icon name={copied === 'all' ? 'check' : 'copy'} size={12} /> {copied === 'all' ? 'Copied' : 'Copy all'}
          </button>
        )}
      </div>

      <div className="px-4 py-3 font-mono text-[13px] leading-[1.7]">
        {lines.map((l, i) => {
          if (l.kind === 'note') return <div key={i} className="mt-2 font-sans text-footnote text-white/55 first:mt-0">{fillNodes(l.text, vars)}</div>
          n += 1
          const idx = n
          return (
            <div key={i} className="group/cmd relative -mx-2 flex gap-2.5 rounded-md px-2 py-0.5 hover:bg-white/5">
              <span className="text-white/35 select-none">{prompt}</span>
              <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-words">{fillNodes(l.text, vars)}</pre>
              <button onClick={() => copy(commands[idx], idx)} aria-label="Copy command" title="Copy"
                className={cx('self-start rounded-md px-1.5 py-0.5 font-sans text-caption transition',
                  copied === idx ? 'text-[#30d158]' : 'text-white/45 opacity-0 hover:bg-white/10 hover:text-white group-hover/cmd:opacity-100 focus:opacity-100')}>
                {copied === idx ? <Icon name="check" size={13} /> : <Icon name="copy" size={13} />}
              </button>
            </div>
          )
        })}
      </div>

      {output && (
        <div className="border-t border-white/10 bg-black/25 px-4 py-3">
          <div className="mb-1 font-sans text-caption text-white/45">You should see</div>
          <pre className="overflow-x-auto font-mono text-[12.5px] leading-[1.65] whitespace-pre text-white/75">{fill(output, vars)}</pre>
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-2.5 border-t border-white/10 px-4 py-2.5 text-footnote text-white/70 hover:text-white">
        <input type="checkbox" checked={done} onChange={(e) => { setDone(block.id, e.target.checked); setDoneState(e.target.checked) }}
          className="h-4 w-4 accent-[#30d158]" />
        {done ? 'Done' : 'Mark as done when it works'}
      </label>
    </div>
  )
}

/** Text with {{inputs}} filled in and highlighted, so readers see what came from their answers. */
function fillNodes(text: string, vars: Record<string, string>) {
  const parts: React.ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(TOKEN)) {
    parts.push(text.slice(last, m.index))
    const v = vars[m[1]]
    parts.push(
      <span key={m.index} className={cx('rounded px-0.5', v ? 'bg-[#0a84ff]/25 text-[#9fcbff]' : 'bg-[#ff9f0a]/20 text-[#ffd60a]')} title={`From "${m[1]}" above`}>
        {v || `<${m[1]}>`}
      </span>,
    )
    last = (m.index ?? 0) + m[0].length
  }
  parts.push(text.slice(last))
  return parts
}
