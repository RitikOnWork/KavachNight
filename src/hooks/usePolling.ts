import { useCallback, useEffect, useRef, useState } from 'react'

interface PollingResult<T> {
  data: T | null
  error: Error | null
  loading: boolean
  refresh: () => Promise<void>
}

export function usePolling<T>(fn: () => Promise<T>, intervalMs: number): PollingResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(fn)

  useEffect(() => {
    fnRef.current = fn
  }, [fn])

  const refresh = useCallback(async () => {
    try {
      setError(null)
      const result = await fnRef.current()
      setData(result)
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error('Polling failed'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0)
    const timer = window.setInterval(() => void refresh(), intervalMs)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(timer)
    }
  }, [intervalMs, refresh])

  return { data, error, loading, refresh }
}
