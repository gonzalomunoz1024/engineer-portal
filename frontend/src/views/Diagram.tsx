import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/ui/Icons'
import { useIsDark } from '../hooks/useIsDark'

type Mermaid = typeof import('mermaid').default

let loading: Promise<Mermaid> | undefined
let queue: Promise<unknown> = Promise.resolve()
let seq = 0

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/**
 * Draws Mermaid text as an SVG in the portal's own colours. The library is large, so it loads
 * the first time a page shows a diagram, and drawings run one at a time (Mermaid measures in the
 * page and does not like company).
 */
export function drawDiagram(source: string): Promise<string> {
  const job = queue.then(async () => {
    const mermaid = await (loading ??= import('mermaid').then((m) => m.default))
    const dark = document.documentElement.classList.contains('dark')
    mermaid.initialize({
      startOnLoad: false,
      // strict: no scripts, no HTML labels, no click handlers from the diagram's text
      securityLevel: 'strict',
      suppressErrorRendering: true,
      // flat shapes with one hairline: the newer look adds shadows the rest of the portal does not have
      look: 'classic',
      theme: 'base',
      fontFamily: css('--font-sans') || '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
      themeVariables: {
        darkMode: dark,
        fontSize: '14px',
        background: 'transparent',
        primaryColor: css('--color-surface-secondary'),
        primaryTextColor: css('--color-text-primary'),
        primaryBorderColor: css('--color-border'),
        secondaryColor: css('--color-surface-tertiary'),
        secondaryTextColor: css('--color-text-primary'),
        secondaryBorderColor: css('--color-border'),
        tertiaryColor: css('--color-surface'),
        tertiaryTextColor: css('--color-text-primary'),
        tertiaryBorderColor: css('--color-border-light'),
        lineColor: css('--color-text-tertiary'),
        textColor: css('--color-text-primary'),
        mainBkg: css('--color-surface-secondary'),
        nodeBorder: css('--color-border'),
        clusterBkg: css('--color-surface-tertiary'),
        clusterBorder: css('--color-border-light'),
        edgeLabelBackground: css('--color-surface'),
        titleColor: css('--color-text-primary'),
        noteBkgColor: css('--color-surface-tertiary'),
        noteTextColor: css('--color-text-primary'),
        noteBorderColor: css('--color-border'),
        actorBkg: css('--color-surface-secondary'),
        actorBorder: css('--color-border'),
        actorTextColor: css('--color-text-primary'),
        signalColor: css('--color-text-secondary'),
        signalTextColor: css('--color-text-primary'),
        labelBoxBkgColor: css('--color-surface-secondary'),
        labelBoxBorderColor: css('--color-border'),
        activationBkgColor: css('--color-surface-tertiary'),
        activationBorderColor: css('--color-border'),
      },
    })
    const { svg } = await mermaid.render(`portal-diagram-${++seq}`, source)
    return svg
  })
  // one bad diagram must not stop the ones queued behind it
  queue = job.catch(() => undefined)
  return job
}

/** What Mermaid said, cut down to the part a person can act on. */
export function diagramError(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e)
  const line = /line (\d+)/i.exec(text)
  if (/No diagram type detected|UnknownDiagramError/i.test(text))
    return 'Start with the kind of diagram on the first line, such as "flowchart LR" or "sequenceDiagram".'
  return line ? `Line ${line[1]} has something Mermaid cannot read.` : 'Mermaid cannot read this diagram yet.'
}

/** A diagram written as Mermaid text, drawn. Redraws when the text or the light/dark theme changes. */
export function Diagram({ source, quietErrors }: { source: string; quietErrors?: boolean }) {
  const dark = useIsDark()
  const [svg, setSvg] = useState<string>()
  const [error, setError] = useState<string>()
  const last = useRef('')

  useEffect(() => {
    const text = source.trim()
    if (!text) {
      setSvg(undefined)
      setError(undefined)
      return
    }
    let stale = false
    last.current = text
    drawDiagram(text)
      .then((out) => {
        if (stale) return
        setSvg(out)
        setError(undefined)
      })
      .catch((e) => {
        if (!stale) setError(diagramError(e))
      })
    return () => {
      stale = true
    }
  }, [source, dark])

  if (!source.trim()) return null
  return (
    <div data-diagram className="diagram">
      {svg ? (
        // the SVG comes from Mermaid in strict mode, which escapes the diagram's text
        <div className={error && !quietErrors ? 'opacity-40' : undefined} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        !error && <div className="h-40 animate-pulse-subtle rounded-lg bg-surface-secondary" />
      )}
      {error && !quietErrors && (
        <div role="status" className="mt-2 flex items-start gap-2 rounded-md bg-warning-tint px-3 py-2 text-footnote text-warning">
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}

/**
 * Draws every ```mermaid fence inside a rendered text block, in place. The source stays on the
 * element, so a theme change can draw it again.
 */
export function drawFences(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('pre[data-mermaid], div[data-mermaid-source]').forEach((el) => {
    const source = el.dataset.mermaidSource ?? el.textContent ?? ''
    let holder = el
    if (el.tagName === 'PRE') {
      holder = document.createElement('div')
      holder.className = 'diagram'
      holder.dataset.mermaidSource = source
      holder.dataset.diagram = ''
      el.replaceWith(holder)
    }
    drawDiagram(source.trim())
      .then((svg) => {
        holder.innerHTML = svg
      })
      .catch((e) => {
        holder.innerHTML = ''
        const note = document.createElement('div')
        note.className = 'rounded-md bg-warning-tint px-3 py-2 text-footnote text-warning'
        note.textContent = diagramError(e)
        holder.append(note)
      })
  })
}
