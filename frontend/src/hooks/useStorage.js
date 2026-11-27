import { useState, useEffect } from 'react'
import { storageApi } from '../services/api'

/**
 * Custom React hook for accessing current tenant storage quota and statistics.
 * Beginner-friendly demonstration of custom hooks in React!
 */
export const useStorageQuota = () => {
  const [quota, setQuota] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchQuota = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await storageApi.usage()
      if (res.data?.success && res.data?.data) {
        setQuota(res.data.data)
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchQuota()
  }, [])

  return { quota, loading, error, refreshQuota: fetchQuota }
}
