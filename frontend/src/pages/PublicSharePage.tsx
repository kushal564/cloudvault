import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { sharingApi } from '../lib/api'
import {
  HardDrive,
  FileText,
  Download,
  Lock,
  AlertCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react'

export const PublicSharePage: React.FC = () => {
  const { token } = useParams<{ token: string }>()
  const [shareInfo, setShareInfo] = useState<any | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)

  useEffect(() => {
    if (!token) return
    const fetchDetails = async () => {
      try {
        const res = await sharingApi.publicDetails(token)
        if (res?.data?.data) {
          setShareInfo(res.data.data)
        }
      } catch (err: any) {
        setError(err.response?.data?.message || 'Invalid or expired share link')
      } finally {
        setIsLoading(false)
      }
    }
    fetchDetails()
  }, [token])

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    setError(null)
    setIsDownloading(true)

    try {
      const res = await sharingApi.publicDownload(token, password || undefined)
      const downloadUrl = res?.data?.data?.url || res?.data?.data?.downloadUrl
      if (downloadUrl) {
        window.location.href = downloadUrl
      } else {
        setError('Failed to generate download URL')
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Access denied. Incorrect password or expired token.')
    } finally {
      setIsDownloading(false)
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
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 text-slate-100">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-500/20 mb-3">
          <HardDrive className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white">CloudVault Secure Transfer</h2>
        <p className="mt-1 text-xs text-slate-400">Authenticated Object Access Delivery</p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-900 py-8 px-6 shadow-2xl rounded-2xl border border-slate-800 sm:px-8">
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <p className="text-center text-xs text-slate-400 py-8">Verifying token signature...</p>
          ) : shareInfo ? (
            <form onSubmit={handleDownload} className="space-y-5">
              <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center gap-3.5">
                <div className="p-2.5 rounded-lg bg-indigo-600/20 text-indigo-400">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{shareInfo.filename}</p>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    {formatBytes(shareInfo.fileSize)} • {shareInfo.contentType || 'binary'}
                  </p>
                </div>
              </div>

              {shareInfo.hasPassword && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    Enter Access Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password provided by sender"
                    className="block w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isDownloading}
                className="w-full flex justify-center items-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 transition shadow-lg shadow-indigo-600/30"
              >
                <Download className="w-4 h-4" />
                {isDownloading ? 'Retrieving S3 Object...' : 'Download File'}
              </button>

              <div className="pt-2 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Protected by CloudVault SHA-256 integrity verification</span>
              </div>
            </form>
          ) : (
            <p className="text-center text-xs text-slate-400 py-6">
              File not found or link has expired.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
