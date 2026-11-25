import React, { useState, useEffect } from 'react'
import { storageApi } from '../lib/api'
import {
  BarChart3,
  HardDrive,
  PieChart as PieIcon,
  Files,
  TrendingUp,
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts'

export const StorageAnalyticsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadAnalytics = async () => {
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
    loadAnalytics()
  }, [])

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  const typeData = [
    { name: 'PDF Docs', value: 45, color: '#6366f1' },
    { name: 'Images', value: 25, color: '#10b981' },
    { name: 'Plain Text', value: 15, color: '#f59e0b' },
    { name: 'Other', value: 15, color: '#94a3b8' },
  ]

  const formatPercent = (used: number, total: number): string => {
    if (!total || total <= 0 || !used || used <= 0) return '0%'
    const pct = (used / total) * 100
    if (pct < 0.01) return '< 0.01%'
    if (pct < 1) return `${pct.toFixed(2)}%`
    return `${pct.toFixed(1)}%`
  }

  const usedBytes = analytics?.storageUsedBytes || 0
  const quotaBytes = analytics?.storageQuotaBytes || 10737418240
  const quotaPercentLabel = formatPercent(usedBytes, quotaBytes)
  const quotaPercentWidth = quotaBytes > 0
    ? Math.min(100, Math.max(usedBytes > 0 ? 0.8 : 0, (usedBytes / quotaBytes) * 100))
    : 0

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Storage & Usage Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Detailed capacity breakdown, bandwidth distribution, and top storage consumers
        </p>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Storage Consumed</span>
            <HardDrive className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {formatBytes(analytics?.storageUsedBytes || 0)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            of {formatBytes(quotaBytes)} ({quotaPercentLabel})
          </p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${quotaPercentWidth}%` }}
            />
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Objects</span>
            <Files className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{analytics?.fileCount || 0}</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Managed PostgreSQL metadata records</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Bandwidth Delivered</span>
            <TrendingUp className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{analytics?.downloadCount || 0} Downloads</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Zero latency direct presigned streaming</p>
        </div>
      </div>

      {/* Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Storage by Content-Type */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Storage by Format</h2>
            <PieIcon className="w-4 h-4 text-slate-400" />
          </div>

          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {typeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="flex justify-center gap-6 text-xs text-slate-600 dark:text-slate-300 mt-2">
            {typeData.map((d) => (
              <div key={d.name} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                <span>{d.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top 5 Files by Size */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Top Storage Objects</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2">Filename</th>
                  <th className="px-4 py-2">Size</th>
                  <th className="px-4 py-2">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics?.topFiles?.length ? (
                  analytics.topFiles.map((tf: any) => (
                    <tr key={tf.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                        {tf.originalFilename}
                      </td>
                      <td className="px-4 py-3 font-mono">{formatBytes(tf.fileSize)}</td>
                      <td className="px-4 py-3 font-mono">v{tf.currentVersion}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                      No large files registered yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
