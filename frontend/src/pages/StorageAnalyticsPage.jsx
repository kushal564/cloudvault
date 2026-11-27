import React, { useState, useEffect } from 'react'
import { storageApi } from '../services/api'
import { formatBytes, formatPercent, getProgressBarWidth } from '../utils/formatters'
import {
  IconChart,
  IconHardDrive,
  IconFile,
  IconRefresh,
} from '../components/Icons'

export const StorageAnalyticsPage = () => {
  const [analytics, setAnalytics] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadAnalytics = async () => {
    setIsLoading(true)
    try {
      const res = await storageApi.analytics()
      if (res?.data?.data) {
        setAnalytics(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load storage analytics:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadAnalytics()
  }, [])

  const quota = analytics?.quota
  const storageByType = analytics?.storageByType || {}
  const filesByType = analytics?.filesByType || {}
  const topFiles = analytics?.topFiles || []

  const totalUsed = quota?.usedStorageBytes || 0

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Storage Analytics</h1>
          <p className="page-subtitle">Detailed distribution of tenant storage consumption by MIME type and largest objects</p>
        </div>

        <button onClick={loadAnalytics} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      {isLoading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <span>Computing storage distributions...</span>
        </div>
      ) : (
        <>
          {/* Storage by Content Type */}
          <div className="card card-padded" style={{ marginBottom: '28px' }}>
            <h3 className="card-title" style={{ marginBottom: '16px' }}>Storage by Content Category</h3>
            {Object.keys(storageByType).length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No categorized files yet</div>
                <p className="empty-state-desc">Upload documents and images to see categorical storage breakdown.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {Object.entries(storageByType).map(([category, bytes]) => {
                  const percentLabel = formatPercent(bytes, totalUsed)
                  const barWidth = getProgressBarWidth(null, bytes, totalUsed)
                  const fileCount = filesByType[category] || 0
                  return (
                    <div key={category}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '13px', marginBottom: '6px' }}>
                        <span style={{ fontWeight: 600 }}>{category} ({fileCount} files)</span>
                        <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                          {formatBytes(bytes)} ({percentLabel})
                        </span>
                      </div>
                      <div className="progress-bar-bg">
                        <div className="progress-bar-fill" style={{ width: `${barWidth}%` }}></div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Top 10 Largest Files */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Top 10 Largest Stored Objects</h3>
            </div>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Filename</th>
                    <th>Type</th>
                    <th>Size</th>
                  </tr>
                </thead>
                <tbody>
                  {topFiles.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="empty-state">
                        <div className="empty-state-title">No objects found</div>
                      </td>
                    </tr>
                  ) : (
                    topFiles.map((f) => (
                      <tr key={f.id}>
                        <td style={{ fontWeight: 600 }}>{f.name}</td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{f.contentType}</td>
                        <td className="font-mono" style={{ fontSize: '12px' }}>{formatBytes(f.size)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
