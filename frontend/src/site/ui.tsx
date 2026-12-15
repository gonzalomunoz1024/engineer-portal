import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from './shell/icons'

/** The top of a documentation page. */
export function DocHeader({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: ReactNode }) {
  return (
    <header className="ls-doc-header">
      {eyebrow && <p className="ls-eyebrow">{eyebrow}</p>}
      <h1 tabIndex={-1}>{title}</h1>
      {lead && <p className="ls-lead">{lead}</p>}
    </header>
  )
}

/** A section heading that "On this page" lists and a link can point at. */
export function H2({ id, children }: { id: string; children: ReactNode }) {
  return <h2 id={id} data-toc>{children}</h2>
}

export function Steps({ children }: { children: ReactNode }) {
  return <div className="ls-steps">{children}</div>
}

/** One numbered thing to do, with the picture of the screen beside it. */
export function Step({ n, id, title, shot, children }: { n: number; id: string; title: string; shot?: ReactNode; children: ReactNode }) {
  return (
    <section className={'ls-step' + (shot ? ' has-shot' : '')} aria-labelledby={id}>
      <div className="ls-step-text">
        <h2 id={id} data-toc>
          <span className="ls-step-n" aria-hidden="true">{n}</span>
          <span><span className="ls-visually-hidden">Step {n}: </span>{title}</span>
        </h2>
        {children}
      </div>
      {shot && <div className="ls-step-shot">{shot}</div>}
    </section>
  )
}

/**
 * A screenshot of LightSpeed Studio. The picture is read from /lightspeed/screens/<file>.png.
 * Until that file exists, the frame says which capture belongs there, so a page never shows a broken image.
 */
export function Shot({ file, alt, caption }: { file: string; alt: string; caption: string }) {
  const [missing, setMissing] = useState(false)
  return (
    <figure className="ls-shot">
      {missing ? (
        <div className="ls-shot-empty" role="img" aria-label={`Screenshot to add: ${alt}`}>
          <div className="ls-shot-bar" aria-hidden="true"><span /><span /></div>
          <div className="ls-shot-note">
            <Icon name="image" size={28} />
            <strong>Screenshot goes here</strong>
            <span>{alt}</span>
            <code>screens/{file}.png</code>
          </div>
        </div>
      ) : (
        <img src={`/lightspeed/screens/${file}.png`} alt={alt} loading="lazy" onError={() => setMissing(true)} />
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

const CALLOUT_ICON: Record<string, IconName> = { info: 'info', tip: 'check', warning: 'warning', review: 'warning' }

export function Callout({ kind = 'info', title, children }: { kind?: 'info' | 'tip' | 'warning' | 'review'; title: string; children: ReactNode }) {
  return (
    <div className={`ls-callout is-${kind}`} role="note">
      <Icon name={CALLOUT_ICON[kind]} />
      <div>
        <p className="ls-callout-title">{title}</p>
        {children}
      </div>
    </div>
  )
}

/** Marks text that was written without its source, so the team knows what to confirm before launch. */
export function NeedsReview({ children }: { children: ReactNode }) {
  return <Callout kind="review" title="Draft: confirm before launch">{children}</Callout>
}

export function CodeBlock({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* the text is still there to select */
    }
  }
  return (
    <div className="ls-code">
      <div className="ls-code-head">
        <span>{label}</span>
        <button type="button" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre tabIndex={0} aria-label={label}><code>{code}</code></pre>
    </div>
  )
}

/** A row of boxes joined by arrows: what happens, in order. */
export function Flow({ label, items }: { label: string; items: { title: string; sub: string; tone?: 'ok' | 'info' }[] }) {
  return (
    <ol className="ls-flow" aria-label={label}>
      {items.map((it) => (
        <li key={it.title} className={it.tone ? `is-${it.tone}` : undefined}>
          <strong>{it.title}</strong>
          <span>{it.sub}</span>
        </li>
      ))}
    </ol>
  )
}

export function CardGrid({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  return <div className={`ls-cards cols-${cols}`}>{children}</div>
}

/** A card that is one link: the whole card is the target, the heading is its name. */
export function LinkCard({ to, eyebrow, title, children, icon }: { to: string; eyebrow?: string; title: string; children: ReactNode; icon?: IconName }) {
  return (
    <Link to={to} className="ls-card is-link">
      {icon && <span className="ls-card-icon"><Icon name={icon} size={22} /></span>}
      {eyebrow && <span className="ls-card-eyebrow">{eyebrow}</span>}
      <span className="ls-card-title">{title} <Icon name="arrow" size={18} /></span>
      <span className="ls-card-body">{children}</span>
    </Link>
  )
}

export function Card({ title, children, icon }: { title: string; children: ReactNode; icon?: IconName }) {
  return (
    <div className="ls-card">
      {icon && <span className="ls-card-icon"><Icon name={icon} size={22} /></span>}
      <h3 className="ls-card-title">{title}</h3>
      <div className="ls-card-body">{children}</div>
    </div>
  )
}

export function Button({ to, children, variant = 'primary' }: { to: string; children: ReactNode; variant?: 'primary' | 'secondary' | 'onred' }) {
  return (
    <Link to={to} className={`ls-button is-${variant}`}>
      {children}
      <Icon name="arrow" size={18} />
    </Link>
  )
}

/** A table that scrolls sideways on a small screen instead of breaking the page. */
export function Table({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="ls-table" tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption className="ls-visually-hidden">{caption}</caption>
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
