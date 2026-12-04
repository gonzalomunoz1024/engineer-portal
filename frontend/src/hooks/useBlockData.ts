import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { applyTransform } from '../lib/data'
import type { Block, InvokeResult } from '../types'

export interface BlockData {
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** the raw API response */
  raw?: unknown
  /** after the transform: what the view draws */
  output?: unknown
  result?: InvokeResult
  error?: string
  refresh: () => void
}

/**
 * Runs a block's recipe: query through the invoke proxy, then the JSONata transform.
 * Re-runs when the query, transform or variables change.
 */
export function useBlockData(block: Block, variables: Record<string, string>, fresh = false): BlockData {
  const [state, setState] = useState<Omit<BlockData, 'refresh'>>({ status: block.query ? 'loading' : 'idle' })
  const [tick, setTick] = useState(0)
  const seq = useRef(0)
  const queryKey = JSON.stringify(block.query ?? null)
  const varsKey = JSON.stringify(variables)

  useEffect(() => {
    const q = block.query
    if (!q || !q.connectionId) {
      setState({ status: 'idle' })
      return
    }
    const mine = ++seq.current
    setState((s) => ({ ...s, status: 'loading' }))
    api
      .invoke(q, variables, fresh || tick > 0)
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
  }, [queryKey, block.transform, varsKey, tick])

  const refresh = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, refresh }
}
