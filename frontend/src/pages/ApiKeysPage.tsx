import React, { useState, useEffect } from 'react'
import { apiKeysApi } from '../lib/api'
import {
  KeyRound,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Terminal,
  X,
  ShieldCheck,
} from 'lucide-react'

export const ApiKeysPage: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Create Key Modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [createdKey, setCreatedKey] = useState<any | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const loadKeys = async () => {
    setIsLoading(true)
    try {
      const res = await apiKeysApi.list()
      if (res?.data?.data) {
        setKeys(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load API keys:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadKeys()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!keyName.trim()) return
    setIsCreating(true)

    try {
      const res = await apiKeysApi.create({ name: keyName.trim() })
      if (res?.data?.data) {
        setCreatedKey(res.data.data)
        loadKeys()
      }
    } catch (err) {
      alert('Failed to generate API key')
    } finally {
      setIsCreating(false)
    }
  }

  const handleRevoke = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this API key immediately? External apps using this key will be blocked.')) return
    try {
      await apiKeysApi.revoke(id)
      loadKeys()
    } catch (err) {
      alert('Failed to revoke API key')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert('Copied to clipboard!')
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Developer API Keys</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Authenticate programmatic file storage requests from your external backends and workflows
          </p>
        </div>

        <button
          onClick={() => {
            setCreatedKey(null)
            setKeyName('')
            setIsModalOpen(true)
          }}
          className="btn-primary text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Create Live API Key
        </button>
      </div>

      {/* Code Snippet */}
      <div className="bg-indigo-50/70 dark:bg-[#0e1424] text-slate-800 dark:text-slate-200 p-5 rounded-2xl border border-indigo-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-xs font-mono uppercase text-indigo-600 dark:text-indigo-400 font-semibold">Header Authentication</span>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Pass your generated key using the <code className="text-indigo-600 dark:text-indigo-300 font-mono bg-indigo-100/60 dark:bg-indigo-950/60 px-1 py-0.5 rounded">X-API-Key</code> request header:
          </p>
        </div>
        <div className="bg-slate-900 dark:bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 font-mono text-xs text-emerald-400">
          X-API-Key: cv_live_948f2b3e817a02c...
        </div>
      </div>

      {/* Keys Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Name / Label</th>
                <th className="px-6 py-3">Key Prefix</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3">Last Used</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm">
                    No API keys created yet. Generate one to integrate external systems.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <KeyRound className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                        <span className="font-semibold text-slate-900 dark:text-white">{k.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                      {k.keyPrefix ? `${k.keyPrefix}••••••••••••` : 'cv_live_••••'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(k.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                          k.revoked
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {k.revoked ? 'REVOKED' : 'ACTIVE'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {!k.revoked && (
                        <button
                          onClick={() => handleRevoke(k.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded border border-rose-200 dark:border-rose-800 transition"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Generate Developer API Key</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!createdKey ? (
              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                <div>
                  <label className="label">
                    Key Purpose / Name
                  </label>
                  <input
                    type="text"
                    required
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    placeholder="e.g. Production Ingestion Service"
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
                    {isCreating ? 'Generating...' : 'Generate API Key'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="p-3 bg-amber-50 dark:bg-amber-950/80 rounded-xl border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-semibold">Store this secret key safely!</strong>
                    <span>
                      For security, this raw key is stored as a SHA-256 hash in our database and will NEVER be shown again.
                    </span>
                  </div>
                </div>

                <div>
                  <label className="label">
                    Live API Key
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={createdKey.apiKey}
                      className="input font-mono text-xs select-all"
                    />
                    <button
                      onClick={() => copyToClipboard(createdKey.apiKey)}
                      className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="btn-primary text-xs"
                  >
                    I Have Saved My Key
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
