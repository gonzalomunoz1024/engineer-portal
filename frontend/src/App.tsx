import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import { Site } from './site/Site'

// The page builder that came before the LightSpeed site. It is still here, at /workspace,
// but nothing on the site links to it and its code is only loaded when one of its addresses is opened.
const WorkspaceApp = lazy(() => import('./WorkspaceApp'))

const WORKSPACE = ['/workspace', '/s/', '/edit/', '/studio/', '/hub', '/paths', '/glossary', '/tags/', '/preview/']

export function isWorkspacePath(pathname: string): boolean {
  return WORKSPACE.some((p) => (p.endsWith('/') ? pathname.startsWith(p) : pathname === p || pathname.startsWith(p + '/')))
}

export default function App() {
  const { pathname } = useLocation()
  if (isWorkspacePath(pathname)) {
    return (
      <Suspense fallback={null}>
        <WorkspaceApp />
      </Suspense>
    )
  }
  return <Site />
}
