import { useCallback, useEffect, useState } from 'react'

export default function useAdminRecords(loader) {
  const [records, setRecords] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await loader()
      const list = Array.isArray(result) ? result : result?.records
      if (!Array.isArray(list)) throw new Error('The service returned an unexpected response.')
      setRecords(list)
      setData(result)
      return true
    } catch (loadError) {
      setError(loadError.message || 'Records could not be loaded.')
      return false
    } finally {
      setLoading(false)
    }
  }, [loader])

  useEffect(() => { refresh() }, [refresh, retryKey])

  const retry = useCallback(() => setRetryKey((key) => key + 1), [])
  return { records, setRecords, data, loading, error, refresh, retry }
}
