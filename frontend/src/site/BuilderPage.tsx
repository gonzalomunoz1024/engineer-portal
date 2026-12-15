import { lazy, Suspense, useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { ReaderPage } from '../types'
import { Callout, DocHeader } from './ui'

// the page builder's own block renderer: whatever a page is made of there is drawn the same way here
const LiveBlock = lazy(() => import('../components/LiveBlock').then((m) => ({ default: m.LiveBlock })))

/**
 * A page of the site that is not written in code: it is made in the page builder and read from it,
 * published version only. Edit it there and the site shows the change; nothing is deployed.
 */
export function BuilderPage({ space, page, title, lead }: { space: string; page: string; title: string; lead: string }) {
  const [loaded, setLoaded] = useState<ReaderPage | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    api.read(space, page).then((p) => live && setLoaded(p), () => live && setFailed(true))
    return () => {
      live = false
    }
  }, [space, page])

  return (
    <>
      <DocHeader title={loaded?.content.title ?? title} lead={loaded?.content.summary ?? lead} />
      {failed && (
        <Callout kind="warning" title="This page could not be loaded">
          <p>It is served by the page builder, which did not answer. Try again in a moment.</p>
        </Callout>
      )}
      {!loaded && !failed && <p role="status">Loading…</p>}
      {loaded && (
        <Suspense fallback={<p role="status">Loading…</p>}>
          <div className="ls-builder">
            {loaded.content.blocks.map((b) => (
              <LiveBlock key={b.id} block={b} vars={{}} pageId={loaded.page.id} />
            ))}
          </div>
          <p className="ls-builder-note">
            This page was made in the page builder, not written in code. <a href={`/edit/${loaded.page.id}`}>Edit this page</a>.
          </p>
        </Suspense>
      )}
    </>
  )
}
