import React, { useState, useEffect } from 'react'
import { auditApi } from '../lib/api'
import {
  ShieldCheck,
  RefreshCw,
} from 'lucide-react'

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([])
  const [actionFilter, setActionFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  const loadLogs = async () => {
    setIsLoading(true)
    try {
      const res = await auditApi.list({ action: actionFilter || undefined })
      if (res?.data?.data?.content) {
        setLogs(res.data.data.content)
      } else if (Array.isArray(res?.data?.data)) {
        setLogs(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [actionFilter])

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Security Audit Logs</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Immutable compliance record of all administrative operations, access tokens, and file events
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="input text-xs w-48"
          >
            <option value="">All Actions</option>
            <option value="FILE_UPLOAD">FILE_UPLOAD</option>
            <option value="FILE_DOWNLOAD">FILE_DOWNLOAD</option>
            <option value="FILE_DELETE">FILE_DELETE</option>
            <option value="SHARE_LINK_CREATED">SHARE_LINK_CREATED</option>
            <option value="API_KEY_CREATED">API_KEY_CREATED</option>
            <option value="API_KEY_REVOKED">API_KEY_REVOKED</option>
            <option value="USER_INVITED">USER_INVITED</option>
            <option value="ROLE_UPDATED">ROLE_UPDATED</option>
            <option value="STATUS_UPDATED">STATUS_UPDATED</option>
            <option value="SUBSCRIPTION_UPDATED">SUBSCRIPTION_UPDATED</option>
          </select>

          <button
            onClick={loadLogs}
            title="Refresh"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Action</th>
                <th className="px-6 py-3">Resource / Target</th>
                <th className="px-6 py-3">User ID</th>
                <th className="px-6 py-3">Client IP</th>
                <th className="px-6 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm">
                    No audit records registered yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                    <td className="px-6 py-3.5">
                      <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs font-mono text-slate-700 dark:text-slate-300 truncate max-w-xs">
                      {log.resourceType ? `${log.resourceType}: ` : ''}
                      {log.resourceId || '—'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {log.userId ? log.userId.substring(0, 8) + '...' : 'System'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-400 dark:text-slate-500 font-mono">
                      {log.ipAddress || '127.0.0.1'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
