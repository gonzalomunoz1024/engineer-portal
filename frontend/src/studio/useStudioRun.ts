import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { applyTransform } from '../lib/data'
import type { Block, InvokeResult } from '../types'

export interface StudioRun {
  running: boolean
  result?: InvokeResult
  raw?: unknown
  output?: unknown
  transformError?: string
  run: () => void
}

/**
 * The Studio's live loop: every change to the request re-runs it (debounced), every change to
 * the transform re-applies it to the last response instantly. Always fresh, never cached.
 */
export function useStudioRun(block: Block, vars: Record<string, string>): StudioRun {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<InvokeResult>()
  const [output, setOutput] = useState<unknown>()
  const [transformError, setTransformError] = useState<string>()
  const [tick, setTick] = useState(0)
  const seq = useRef(0)
  const q = block.query
  const queryKey = JSON.stringify(q ?? null) + JSON.stringify(vars)

  useEffect(() => {
    if (!q?.connectionId || !q.path) {
      setResult(undefined)
      return
    }
    const mine = ++seq.current
    const t = setTimeout(() => {
      setRunning(true)
      api
        .invoke(q, vars, true)
        .then((r) => mine === seq.current && setResult(r))
        .catch((e: Error) =>
          mine === seq.current &&
          setResult({ ok: false, status: 0, durationMs: 0, fetchedAt: new Date().toISOString(), cached: false, url: q.path, connectionName: '', body: null, error: e.message }),
        )
        .finally(() => mine === seq.current && setRunning(false))
    }, tick === 0 ? 450 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, tick])

  useEffect(() => {
    let cancelled = false
    const input = result?.ok ? result.body : undefined
    if (input === undefined) {
      setOutput(undefined)
      setTransformError(undefined)
      return
    }
    applyTransform(block.transform, input)
      .then((o) => {
        if (cancelled) return
        setOutput(o)
        setTransformError(undefined)
      })
      .catch((e: Error) => !cancelled && setTransformError(e.message))
    return () => {
      cancelled = true
    }
  }, [result, block.transform])

  return { running, result, raw: result?.body, output, transformError, run: () => setTick((t) => t + 1) }
}
