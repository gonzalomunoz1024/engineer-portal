import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AppHeader } from './components/AppHeader'
import { CommandPalette, useCommandK, type Command } from './components/CommandPalette'
import { ConfirmProvider } from './components/Confirm'
import { ToastProvider } from './components/Toast'
import { useTheme } from './hooks/useTheme'
import { Home } from './pages/Home'
import { Hub } from './pages/Hub'
import { Glossary } from './pages/Glossary'
import { NotFound } from './pages/NotFound'
import { PathPage, PathsIndex } from './pages/Paths'
import { Reader } from './pages/Reader'
import { SpaceView } from './pages/SpaceView'
import { TagPage } from './pages/TagPage'

const Studio = lazy(() => import('./studio/Studio').then((m) => ({ default: m.Studio })))
const Editor = lazy(() => import('./editor/Editor').then((m) => ({ default: m.Editor })))
const TemplatePicker = lazy(() => import('./editor/TemplatePicker').then((m) => ({ default: m.TemplatePicker })))

/** How a new page starts: the template gallery, Devin, or the person's own AI agent. */
export type NewPageStart = 'templates' | 'devin' | 'own' | 'import'

export default function WorkspaceApp() {
  const { mode, cycle } = useTheme()
  const [palette, setPalette] = useState(false)
  const [newPage, setNewPage] = useState<{ spaceId?: string; begin?: NewPageStart } | null>(null)
  const openNew = useCallback((spaceId?: string, begin?: NewPageStart) => setNewPage({ spaceId, begin }), [])
  const navigate = useNavigate()
  const location = useLocation()
  const inStudio = location.pathname.startsWith('/studio/') || location.pathname.startsWith('/edit/')

  const openPalette = useCallback(() => setPalette(true), [])
  useCommandK(openPalette)

  const commands: Command[] = useMemo(
    () => [
      { id: 'home', label: 'Go home', icon: 'grid', run: () => navigate('/workspace') },
      { id: 'health', label: 'Page health', hint: 'Hub', icon: 'heart-pulse', run: () => navigate('/hub') },
      { id: 'spaces', label: 'Manage products and pages', hint: 'Hub', icon: 'grid', run: () => navigate('/hub?tab=spaces') },
      { id: 'connections', label: 'Manage API connections', hint: 'Hub', icon: 'plug', run: () => navigate('/hub?tab=connections') },
      { id: 'new', label: 'New page', hint: 'Blank, described, copied or brought in', icon: 'plus', run: () => openNew() },
      { id: 'compose', label: 'Describe a page for Devin to build', icon: 'wand', run: () => openNew(undefined, 'devin') },
      { id: 'import', label: 'Bring a document in', hint: 'Markdown, HTML or Confluence', icon: 'doc', run: () => openNew(undefined, 'import') },
      { id: 'paths', label: 'Paths', hint: 'Pages to read in order', icon: 'signpost', run: () => navigate('/paths') },
      { id: 'glossary', label: 'Glossary', hint: 'The words we use', icon: 'book', run: () => navigate('/glossary') },
      { id: 'theme', label: 'Toggle dark mode', icon: 'moon', run: cycle },
    ],
    [navigate, cycle, openNew],
  )

  return (
    <ToastProvider>
      <ConfirmProvider>
      <div className="min-h-screen">
        {!inStudio && <AppHeader onSearch={openPalette} mode={mode} onCycleTheme={cycle} />}
        <Routes>
          <Route path="/workspace" element={<Home onSearch={openPalette} />} />
          <Route path="/s/:space" element={<SpaceView onNewPage={openNew} />} />
          <Route path="/s/:space/:page" element={<SpaceView onNewPage={openNew} />} />
          <Route path="/edit/:pageId" element={<Suspense fallback={null}><Editor /></Suspense>} />
          <Route path="/studio/:pageId" element={<Suspense fallback={null}><Studio /></Suspense>} />
          <Route path="/hub" element={<Hub onNewPage={openNew} />} />
          <Route path="/paths" element={<PathsIndex />} />
          <Route path="/paths/:path" element={<PathPage />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/tags/:tag" element={<TagPage />} />
          <Route path="/preview/:token" element={<Preview />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        {palette && <CommandPalette onClose={() => setPalette(false)} commands={commands} />}
        {newPage && <Suspense fallback={null}><TemplatePicker spaceId={newPage.spaceId} begin={newPage.begin} onClose={() => setNewPage(null)} /></Suspense>}
      </div>
      </ConfirmProvider>
    </ToastProvider>
  )
}

/** A draft, opened from its preview link: the page as a reader will see it, with nothing else around it. */
function Preview() {
  const { token = '' } = useParams()
  return (
    <main className="mx-auto max-w-[1280px] px-5 py-6 md:py-10">
      <Reader key={token} previewToken={token} />
    </main>
  )
}
