import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { applyTransform } from '../lib/data'
import type { Block, InvokeResult } from '../types'

export interface BlockData {
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** true while a newer answer is on its way and the last one is still on screen */
  refreshing?: boolean
  /** the raw API response */
  raw?: unknown
  /** after the transform: what the view draws */
  output?: unknown
  result?: InvokeResult
  error?: string
  refresh: () => void
}

interface Options {
  /** skip the shared cache (the authoring tools always run fresh) */
  fresh?: boolean
  /** a published page: run the block's saved request by id, as readers do */
  pageId?: string
  /** keep the data current while the page is open */
  auto?: boolean
}

/** How often an open page asks again. "Live" should stay true without anyone pressing refresh. */
const REFRESH_MS = 60_000

/**
 * Runs a block's recipe: query through the invoke proxy, then the JSONata transform.
 * Re-runs when the query, transform or variables change, and on a quiet timer when `auto` is set.
 */
export function useBlockData(block: Block, variables: Record<string, string>, { fresh = false, pageId, auto = false }: Options = {}): BlockData {
  const [state, setState] = useState<Omit<BlockData, 'refresh'>>({ status: block.query ? 'loading' : 'idle' })
  const [tick, setTick] = useState(0)
  const seq = useRef(0)
  const lastRun = useRef(0)
  const queryKey = JSON.stringify(block.query ?? null)
  const varsKey = JSON.stringify(variables)

  useEffect(() => {
    const q = block.query
    if (!q || !q.connectionId) {
      setState({ status: 'idle' })
      return
    }
    const mine = ++seq.current
    lastRun.current = Date.now()
    // the first load shows a skeleton; later ones keep the last answer on screen
    setState((s) => (s.output === undefined ? { ...s, status: 'loading' } : { ...s, refreshing: true }))
    const again = fresh || tick > 0
    const call = pageId ? api.runBlock(pageId, block.id, variables, again) : api.invoke(q, variables, again)
    call
      .then(async (result) => {
        if (mine !== seq.current) return
        if (!result.ok) {
          setState({ status: 'error', result, raw: result.body, error: result.error ?? 'The API call failed' })
          return
        }
        try {
          const output = await applyTransform(block.transform, result.body)
          if (mine === seq.current) setState({ status: 'ready', result, raw: result.body, output })
        } catch (e) {
          if (mine === seq.current)
            setState({ status: 'error', result, raw: result.body, error: `Transform: ${(e as Error).message}` })
        }
      })
      .catch((e: Error) => mine === seq.current && setState({ status: 'error', error: e.message }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, block.transform, varsKey, tick, pageId])

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  // while the tab is visible, ask again every minute; coming back to the tab catches up at once
  const live = auto && !!block.query?.connectionId
  useEffect(() => {
    if (!live) return
    const due = () => document.visibilityState === 'visible' && Date.now() - lastRun.current >= REFRESH_MS
    const timer = setInterval(() => due() && refresh(), 15_000)
    const onVisible = () => due() && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [live, refresh])

  return { ...state, refresh }
}
