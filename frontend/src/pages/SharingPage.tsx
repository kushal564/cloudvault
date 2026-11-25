import React, { useState, useEffect } from 'react'
import { sharingApi } from '../lib/api'
import {
  Share2,
  Copy,
  Trash2,
  Lock,
  Unlock,
  Clock,
  Download,
  AlertCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'

export const SharingPage: React.FC = () => {
  const [shares, setShares] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const loadShares = async () => {
    setIsLoading(true)
    try {
      const res = await sharingApi.list()
      if (res?.data?.data) {
        setShares(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load shares:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadShares()
  }, [])

  const handleRevoke = async (id: string) => {
    if (!confirm('Revoke this share link immediately?')) return
    try {
      await sharingApi.revoke(id)
      loadShares()
    } catch (err) {
      alert('Failed to revoke share link')
    }
  }

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url)
    alert('Share URL copied to clipboard!')
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Shared Links</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage external public links, cryptographic tokens, password enforcement, and access logs
          </p>
        </div>

        <button
          onClick={loadShares}
          title="Refresh"
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">File Object</th>
                <th className="px-6 py-3">Share Token</th>
                <th className="px-6 py-3">Security</th>
                <th className="px-6 py-3">Downloads</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Expires At</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shares.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 text-sm">
                    No active share links. Create one from the Files & Folders page.
                  </td>
                </tr>
              ) : (
                shares.map((s) => {
                  const isExpired = s.expiresAt && new Date(s.expiresAt) < new Date()
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Share2 className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-xs">
                            {s.filename || 'Shared File'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {s.token ? s.token.substring(0, 8) + '...' : 'Protected'}
                      </td>
                      <td className="px-6 py-3.5">
                        {s.hasPassword ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/80 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                            <Lock className="w-3 h-3" /> Password Protected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                            <Unlock className="w-3 h-3" /> Public Link
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono">
                        {s.downloadCount || 0}
                        {s.downloadLimit ? ` / ${s.downloadLimit}` : ' (unlimited)'}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                            s.isRevoked
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                              : isExpired
                              ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {s.isRevoked ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {s.expiresAt ? new Date(s.expiresAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {s.shareUrl && !s.isRevoked && !isExpired && (
                            <button
                              onClick={() => copyToClipboard(s.shareUrl)}
                              title="Copy Public Link"
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          )}
                          {!s.isRevoked && (
                            <button
                              onClick={() => handleRevoke(s.id)}
                              title="Revoke Link"
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
