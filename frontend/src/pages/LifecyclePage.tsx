import React, { useState, useEffect } from 'react'
import { lifecycleApi } from '../lib/api'
import {
  Archive,
  Trash2,
  RotateCcw,
  Plus,
  Clock,
  AlertTriangle,
  X,
  CheckCircle2,
  FileText,
} from 'lucide-react'

export const LifecyclePage: React.FC = () => {
  const [policies, setPolicies] = useState<any[]>([])
  const [deletedFiles, setDeletedFiles] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<'recycle' | 'policies'>('recycle')
  const [isLoading, setIsLoading] = useState(true)

  // Policy Modal
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [policyName, setPolicyName] = useState('')
  const [retentionDays, setRetentionDays] = useState(30)
  const [isCreating, setIsCreating] = useState(false)

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [policiesRes, trashRes] = await Promise.all([
        lifecycleApi.listPolicies().catch(() => null),
        lifecycleApi.recycleBin().catch(() => null),
      ])
      if (policiesRes?.data?.data) {
        setPolicies(policiesRes.data.data)
      }
      if (trashRes?.data?.data) {
        setDeletedFiles(trashRes.data.data)
      }
    } catch (err) {
      console.error('Failed to load lifecycle data:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleRestore = async (fileId: string) => {
    try {
      await lifecycleApi.restore(fileId)
      loadData()
      alert('File restored to active storage!')
    } catch (err) {
      alert('Failed to restore file')
    }
  }

  const handlePurge = async (fileId: string) => {
    if (!confirm('Permanently delete this object from S3 and wipe metadata? This cannot be undone.')) return
    try {
      await lifecycleApi.purge(fileId)
      loadData()
    } catch (err) {
      alert('Failed to permanently purge file')
    }
  }

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!policyName.trim()) return
    setIsCreating(true)

    try {
      await lifecycleApi.createPolicy({
        name: policyName.trim(),
        retentionDays: Number(retentionDays),
      })
      setIsModalOpen(false)
      setPolicyName('')
      loadData()
    } catch (err) {
      alert('Failed to create retention policy')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDeletePolicy = async (id: string) => {
    if (!confirm('Delete this automated retention policy?')) return
    try {
      await lifecycleApi.deletePolicy(id)
      loadData()
    } catch (err) {
      alert('Failed to delete policy')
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Lifecycle & Data Governance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Automated retention schedules, soft-delete recycle bin, and permanent S3 object purging
          </p>
        </div>

        {activeTab === 'policies' && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="btn-primary text-xs flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> New Retention Policy
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('recycle')}
          className={`pb-3 transition ${
            activeTab === 'recycle'
              ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Recycle Bin ({deletedFiles.length})
        </button>
        <button
          onClick={() => setActiveTab('policies')}
          className={`pb-3 transition ${
            activeTab === 'policies'
              ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Automated Retention Policies ({policies.length})
        </button>
      </div>

      {/* Recycle Bin Tab */}
      {activeTab === 'recycle' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">File Object</th>
                  <th className="px-6 py-3">Size</th>
                  <th className="px-6 py-3">Deleted Date</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {deletedFiles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-400 text-sm">
                      Recycle bin is empty. No soft-deleted objects.
                    </td>
                  </tr>
                ) : (
                  deletedFiles.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <span className="font-semibold text-slate-800 dark:text-white truncate max-w-xs">
                            {f.originalFilename}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-mono">{formatBytes(f.fileSize)}</td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(f.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleRestore(f.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                          <button
                            onClick={() => handlePurge(f.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 rounded transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Purge S3
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Policies Tab */}
      {activeTab === 'policies' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">Policy Name</th>
                  <th className="px-6 py-3">Retention Window</th>
                  <th className="px-6 py-3">Scheduled Action</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {policies.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-400 text-sm">
                      No automated lifecycle policies set.
                    </td>
                  </tr>
                ) : (
                  policies.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="px-6 py-3.5 font-semibold text-slate-800 dark:text-white">{p.name}</td>
                      <td className="px-6 py-3.5 text-xs font-mono">{p.retentionDays} Days</td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        Automatic soft-delete after retention period
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => handleDeletePolicy(p.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Policy Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Define Lifecycle Policy</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePolicy} className="mt-4 space-y-4">
              <div>
                <label className="label">
                  Policy Name
                </label>
                <input
                  type="text"
                  required
                  value={policyName}
                  onChange={(e) => setPolicyName(e.target.value)}
                  placeholder="e.g. 90-Day Temporary Log Retention"
                  className="input"
                />
              </div>

              <div>
                <label className="label">
                  Retention Window (Days)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                  className="input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="btn-primary text-xs"
                >
                  {isCreating ? 'Saving...' : 'Activate Policy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
