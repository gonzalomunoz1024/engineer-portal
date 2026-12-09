import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppHeader } from './components/AppHeader'
import { CommandPalette, useCommandK, type Command } from './components/CommandPalette'
import { ComposeModal } from './components/ComposeModal'
import { ToastProvider } from './components/Toast'
import { useTheme } from './hooks/useTheme'
import { Home } from './pages/Home'
import { Hub } from './pages/Hub'
import { NotFound } from './pages/NotFound'
import { SpaceView } from './pages/SpaceView'

const Studio = lazy(() => import('./studio/Studio').then((m) => ({ default: m.Studio })))
const Editor = lazy(() => import('./editor/Editor').then((m) => ({ default: m.Editor })))
const TemplatePicker = lazy(() => import('./editor/TemplatePicker').then((m) => ({ default: m.TemplatePicker })))

export default function App() {
  const { mode, cycle } = useTheme()
  const [palette, setPalette] = useState(false)
  const [compose, setCompose] = useState(false)
  const [newPage, setNewPage] = useState<{ spaceId?: string } | null>(null)
  const openNew = useCallback((spaceId?: string) => setNewPage({ spaceId }), [])
  const navigate = useNavigate()
  const location = useLocation()
  const inStudio = location.pathname.startsWith('/studio/') || location.pathname.startsWith('/edit/')

  const openPalette = useCallback(() => setPalette(true), [])
  useCommandK(openPalette)

  const commands: Command[] = useMemo(
    () => [
      { id: 'home', label: 'Go home', icon: 'grid', run: () => navigate('/') },
      { id: 'health', label: 'Page health', hint: 'Hub', icon: 'heart-pulse', run: () => navigate('/hub') },
      { id: 'spaces', label: 'Manage spaces and pages', hint: 'Hub', icon: 'grid', run: () => navigate('/hub?tab=spaces') },
      { id: 'connections', label: 'Manage API connections', hint: 'Hub', icon: 'plug', run: () => navigate('/hub?tab=connections') },
      { id: 'new', label: 'New page', hint: 'From a template or blank', icon: 'plus', run: () => openNew() },
      { id: 'compose', label: 'Draft a page with Devin', icon: 'wand', run: () => setCompose(true) },
      { id: 'theme', label: 'Toggle dark mode', icon: 'moon', run: cycle },
    ],
    [navigate, cycle, openNew],
  )

  return (
    <ToastProvider>
      <div className="min-h-screen">
        {!inStudio && <AppHeader onSearch={openPalette} mode={mode} onCycleTheme={cycle} />}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/s/:space" element={<SpaceView onCompose={() => setCompose(true)} onNewPage={openNew} />} />
          <Route path="/s/:space/:page" element={<SpaceView onCompose={() => setCompose(true)} onNewPage={openNew} />} />
          <Route path="/edit/:pageId" element={<Suspense fallback={null}><Editor /></Suspense>} />
          <Route path="/studio/:pageId" element={<Suspense fallback={null}><Studio /></Suspense>} />
          <Route path="/hub" element={<Hub onCompose={() => setCompose(true)} onNewPage={openNew} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        {palette && <CommandPalette onClose={() => setPalette(false)} commands={commands} />}
        {compose && <ComposeModal onClose={() => setCompose(false)} />}
        {newPage && <Suspense fallback={null}><TemplatePicker spaceId={newPage.spaceId} onClose={() => setNewPage(null)} /></Suspense>}
      </div>
    </ToastProvider>
  )
}
