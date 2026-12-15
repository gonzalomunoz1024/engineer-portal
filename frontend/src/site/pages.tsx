import type { ReactElement } from 'react'
import type { IconName } from './shell/icons'
import { Home } from './pages/Home'
import { TutorialOverview } from './pages/TutorialOverview'
import { Concepts } from './pages/Concepts'
import { StepResourceType } from './pages/StepResourceType'
import { StepCredentials } from './pages/StepCredentials'
import { StepCreateWorkflow } from './pages/StepCreateWorkflow'
import { StepUseResource } from './pages/StepUseResource'
import { RunWorkflow } from './pages/RunWorkflow'
import { SandboxPromote } from './pages/SandboxPromote'
import { TutorialReference } from './pages/TutorialReference'
import { Faq } from './pages/Faq'
import { ApiOverview } from './pages/ApiOverview'
import { ApiAuthentication } from './pages/ApiAuthentication'
import { ApiReference } from './pages/ApiReference'
import { BuilderPage } from './BuilderPage'

/**
 * Every page of the site, in reading order. The navigation, the breadcrumbs, Previous and Next,
 * and search are all made from this list, so adding a page is one entry here and one file.
 */
export type SitePage = {
  path: string
  title: string
  /** The shorter name the navigation shows. */
  nav: string
  element: ReactElement
  /** A numbered step of the tutorial (1 to 4). */
  step?: number
  /** Extra words search should find this page by. */
  keywords?: string
  /** Full-width page that lays itself out (the home page). */
  bare?: boolean
}

export type SiteSection = { id: string; label: string; icon: IconName; pages: SitePage[] }

export const SECTIONS: SiteSection[] = [
  {
    id: 'home',
    label: 'Home',
    icon: 'home',
    pages: [{ path: '/', title: 'LightSpeed', nav: 'Home', element: <Home />, bare: true, keywords: 'what is lightspeed console studio providers consumers' }],
  },
  {
    id: 'tutorial',
    label: 'Tutorial',
    icon: 'book',
    pages: [
      { path: '/tutorial', title: 'From an API to a self-service workflow', nav: 'Overview', element: <TutorialOverview />, keywords: 'start getting started onboarding studio guide' },
      { path: '/tutorial/concepts', title: 'Four ideas to know first', nav: 'Key concepts', element: <Concepts /> },
      { path: '/tutorial/resource-type', title: 'Create the resource type', nav: 'Resource type', step: 1, element: <StepResourceType /> },
      { path: '/tutorial/credentials', title: 'Connect credentials', nav: 'Credentials', step: 2, element: <StepCredentials /> },
      { path: '/tutorial/create-workflow', title: 'Create the workflow', nav: 'Create workflow', step: 3, element: <StepCreateWorkflow /> },
      { path: '/tutorial/use-the-resource', title: 'Use the resource', nav: 'Use the resource', step: 4, element: <StepUseResource /> },
      { path: '/tutorial/run', title: 'Run a workflow', nav: 'Run', element: <RunWorkflow /> },
      { path: '/tutorial/sandbox-and-promote', title: 'Sandbox and promote', nav: 'Sandbox and promote', element: <SandboxPromote /> },
      { path: '/tutorial/reference', title: 'Reference', nav: 'Reference', element: <TutorialReference />, keywords: 'cheat sheet fields expressions routes' },
      { path: '/tutorial/faq', title: 'Frequently asked questions', nav: 'FAQ', element: <Faq />, keywords: 'questions help troubleshooting' },
    ],
  },
  {
    id: 'api',
    label: 'API documentation',
    icon: 'code',
    pages: [
      { path: '/api-docs', title: 'API documentation', nav: 'Overview', element: <ApiOverview />, keywords: 'rest http routes endpoints guide' },
      { path: '/api-docs/authentication', title: 'Authentication', nav: 'Authentication', element: <ApiAuthentication />, keywords: 'token bearer oauth idp' },
      { path: '/api-docs/reference', title: 'API reference', nav: 'API reference', element: <ApiReference />, keywords: 'endpoints operations openapi get post patch delete curl request response' },
    ],
  },
]

SECTIONS.push({
  id: 'providers',
  label: 'Provider discovery',
  icon: 'blocks',
  pages: [
    {
      path: '/provider-discovery',
      title: 'Provider discovery',
      nav: 'Provider discovery',
      // made in the page builder (product "lightspeed", page "provider-discovery"), not in this repository's code
      element: <BuilderPage space="lightspeed" page="provider-discovery" title="Provider discovery" lead="Find the nouns and actions in your API, so they can become LightSpeed resource types and workflows." />,
      keywords: 'openapi spec nouns verbs actions onboard provider contribute resource types personas',
    },
  ],
})

export const PAGES: SitePage[] = SECTIONS.flatMap((s) => s.pages)
export const TUTORIAL_STEPS: SitePage[] = PAGES.filter((p) => p.step)

export function sectionOf(page: SitePage): SiteSection {
  return SECTIONS.find((s) => s.pages.includes(page))!
}
