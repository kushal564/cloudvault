import React, { useState, useEffect } from 'react'
import { auditApi } from '../services/api'
import { formatDate } from '../utils/formatters'
import { IconShield, IconRefresh } from '../components/Icons'

export const AuditLogsPage = () => {
  const [logs, setLogs] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const loadAuditLogs = async (pageNum = 0) => {
    setIsLoading(true)
    try {
      const res = await auditApi.list({ page: pageNum, size: 20 })
      const pageData = res?.data?.data
      if (pageData?.content) {
        setLogs(pageData.content)
        setTotalPages(pageData.totalPages || 1)
        setPage(pageData.number || pageNum)
      } else {
        setLogs([])
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err)
      setLogs([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadAuditLogs(0)
  }, [])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Trail & Security Logs</h1>
          <p className="page-subtitle">Immutable compliance log of all tenant uploads, downloads, key operations, and access</p>
        </div>
        <button onClick={() => loadAuditLogs(page)} className="btn btn-secondary btn-sm">
          <IconRefresh size={14} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {logs.length === 0 ? (
          <div className="empty-folder-card" style={{ border: 'none', margin: '40px 0' }}>
            <IconShield size={40} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
            <div className="empty-folder-title">No audit records recorded yet</div>
            <p className="empty-folder-desc">Actions performed by users and API keys within this tenant will be securely recorded here.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>ACTION</th>
                  <th>PERFORMED BY</th>
                  <th>RESOURCE TYPE</th>
                  <th>IP ADDRESS</th>
                  <th>TIMESTAMP</th>
                  <th>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="badge" style={{ background: 'var(--accent-subtle-bg)', color: 'var(--accent-text)', fontFamily: 'monospace' }}>
                        {log.action || log.eventType}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {log.userEmail || log.performedBy || 'System'}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {log.resourceType || 'FILE'}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>
                      {log.ipAddress || '127.0.0.1'}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {formatDate(log.createdAt || log.timestamp)}
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {log.details || log.description || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Page {page + 1} of {totalPages}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                disabled={page <= 0}
                onClick={() => loadAuditLogs(page - 1)}
                className="btn btn-secondary btn-sm"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => loadAuditLogs(page + 1)}
                className="btn btn-secondary btn-sm"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
