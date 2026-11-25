import React, { useState, useEffect } from 'react'
import { uploadsApi } from '../lib/api'
import {
  UploadCloud,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

export const UploadPage: React.FC = () => {
  const [sessions, setSessions] = useState<any[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null)

  const loadSessions = async () => {
    setIsLoading(true)
    try {
      const res = await uploadsApi.listSessions({ status: statusFilter || undefined })
      if (res?.data?.data) {
        setSessions(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load upload sessions:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
  }, [statusFilter])

  const handleCancel = async (sessionId: string) => {
    if (!confirm('Abort and cancel this upload session? Quota reservation will be released.')) return
    try {
      await uploadsApi.cancel(sessionId)
      loadSessions()
    } catch (err) {
      alert('Failed to cancel session')
    }
  }

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Upload Sessions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor direct S3 multipart sessions, upload parts, and session state recovery
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input text-xs w-40"
          >
            <option value="">All Statuses</option>
            <option value="INITIATED">INITIATED</option>
            <option value="UPLOADING">UPLOADING</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="FAILED">FAILED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>

          <button
            onClick={loadSessions}
            title="Refresh"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Session ID / File</th>
                <th className="px-6 py-3">File Size</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Parts</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Expires At</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 text-sm">
                    No upload sessions found.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <React.Fragment key={s.id}>
                    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <UploadCloud className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white block truncate max-w-xs">
                              {s.filename}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                              ID: {s.id.substring(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono">{formatBytes(s.fileSize)}</td>
                      <td className="px-6 py-3.5 text-xs">
                        {s.isMultipart ? (
                          <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                            <Layers className="w-3.5 h-3.5" /> Multipart (S3)
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">Direct Single-PUT</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono">
                        {s.partsUploaded ?? 0} / {s.totalParts || 1}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                            s.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : s.status === 'UPLOADING'
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 animate-pulse'
                              : s.status === 'CANCELLED'
                              ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(s.expiresAt).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {s.isMultipart && (
                            <button
                              onClick={() =>
                                setExpandedSessionId(expandedSessionId === s.id ? null : s.id)
                              }
                              className="p-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                              title="Toggle Parts"
                            >
                              {expandedSessionId === s.id ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {(s.status === 'INITIATED' || s.status === 'UPLOADING') && (
                            <button
                              onClick={() => handleCancel(s.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded border border-rose-200 dark:border-rose-800 transition"
                            >
                              Abort
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedSessionId === s.id && (
                      <tr className="bg-slate-50/50 dark:bg-slate-900/40">
                        <td colSpan={7} className="px-8 py-3 text-xs">
                          <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Multipart Details:</p>
                          <div className="text-slate-500 dark:text-slate-400 font-mono space-y-0.5">
                            <p>S3 Upload ID: {s.s3UploadId || 'local-multipart'}</p>
                            <p>Part Size: {formatBytes(s.partSize || 5242880)}</p>
                            <p>Reserved Quota: {formatBytes(s.fileSize)}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
