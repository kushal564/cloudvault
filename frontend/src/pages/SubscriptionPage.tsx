import React, { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { tenantApi } from '../lib/api'
import {
  CreditCard,
  HardDrive,
  Check,
  Zap,
  Sparkles,
  Shield,
  Clock,
  ArrowRight,
  AlertCircle,
  Building2,
  Lock,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react'

export const SubscriptionPage: React.FC = () => {
  const { user, tenant, updateTenant } = useAuth()
  const [subscription, setSubscription] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null)
  const [modalPlan, setModalPlan] = useState<any | null>(null)
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadSubscription = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await tenantApi.getSubscription()
      if (res.data?.success && res.data?.data) {
        setSubscription(res.data.data)
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load subscription details')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSubscription()
  }, [])

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  const isAdmin = user?.role === 'ADMIN'

  const handlePlanUpgrade = async (planKey: string) => {
    if (!isAdmin) {
      alert('Only Organization Administrators can change subscription tiers.')
      return
    }

    setUpgradingPlan(planKey)
    setActionMessage(null)

    try {
      const res = await tenantApi.updateSubscription(planKey)
      if (res.data?.success) {
        updateTenant({ plan: planKey as any })
        setActionMessage({
          type: 'success',
          text: `Subscription successfully changed to ${planKey} tier! Quota updated immediately.`,
        })
        setModalPlan(null)
        loadSubscription()
      } else {
        setActionMessage({ type: 'error', text: res.data?.message || 'Failed to update plan' })
      }
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        text: err.response?.data?.message || 'Upgrade rejected by server-side authorization check.',
      })
    } finally {
      setUpgradingPlan(null)
    }
  }

  const quotaPercent = subscription?.storageQuotaBytes
    ? Math.min(100, Math.round(((subscription.storageUsedBytes || 0) / subscription.storageQuotaBytes) * 100))
    : 0

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Subscription & Capacity Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Storage quotas, subscription features, and organization limits for{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">{tenant?.name}</span>
          </p>
        </div>

        {!isAdmin && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
            <Lock className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Read-only: Admin privileges required to manage billing</span>
          </div>
        )}
      </div>

      {actionMessage && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2.5 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* Current Plan Overview Card */}
      <div className="card p-6 sm:p-7 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 dark:bg-indigo-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-2xl shadow-lg shadow-indigo-600/30 flex-shrink-0">
              <CreditCard className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {subscription?.plan || tenant?.plan || 'FREE'} Tier Plan
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {subscription?.status || 'Active'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Enterprise S3-Compatible Cloud Storage Infrastructure
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-semibold">
                Monthly Billing
              </span>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                {subscription?.plan === 'ENTERPRISE'
                  ? '$199 / mo'
                  : subscription?.plan === 'PRO'
                  ? '$49 / mo'
                  : '$0 / mo (Free)'}
              </span>
            </div>
          </div>
        </div>

        {/* Quota Progress & Metrics */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
              Storage Consumed
            </span>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white font-mono">
              {formatBytes(subscription?.storageUsedBytes || tenant?.storageUsedBytes || 0)}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              of {formatBytes(subscription?.storageQuotaBytes || tenant?.storageQuotaBytes || 10737418240)} allowance
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
              Remaining Headroom
            </span>
            <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
              {formatBytes(subscription?.remainingBytes || 10737418240)}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Available before upload blocking
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80">
            <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
              Total Managed Files
            </span>
            <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">
              {subscription?.currentFiles ?? 0}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Max limit: {subscription?.maxFiles?.toLocaleString() || '1,000'} files
            </p>
          </div>
        </div>

        {/* Big Progress Bar */}
        <div className="mt-6">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 font-medium mb-2">
            <span>Storage Utilization</span>
            <span className="font-mono font-bold">{quotaPercent}%</span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                quotaPercent > 90
                  ? 'bg-rose-500'
                  : quotaPercent > 75
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-indigo-600 to-indigo-500'
              }`}
              style={{ width: `${quotaPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Upgrade Plan Tier Comparison Matrix */}
      <div>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Available Plans & Tiers</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Upgrade your organization's storage quota and advanced features instantly
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {subscription?.availablePlans?.map((plan: any) => {
            const isCurrent = plan.isCurrent
            const isPro = plan.plan === 'PRO'
            const isEnterprise = plan.plan === 'ENTERPRISE'

            return (
              <div
                key={plan.plan}
                className={`card p-6 flex flex-col justify-between relative transition-all duration-200 ${
                  isCurrent
                    ? 'ring-2 ring-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20'
                    : isPro
                    ? 'border-indigo-200 dark:border-indigo-800/80 shadow-md'
                    : ''
                }`}
              >
                {isPro && !isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                    {isCurrent && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                        Current
                      </span>
                    )}
                  </div>

                  <div className="mb-4">
                    <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {plan.price}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 mb-6">
                    <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {formatBytes(plan.storageBytes)} S3 Storage
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Up to {plan.maxFiles.toLocaleString()} files
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 mb-6">
                    {plan.features?.map((f: string, fIdx: number) => (
                      <li key={fIdx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  {isCurrent ? (
                    <button
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed text-center"
                    >
                      Active Subscription
                    </button>
                  ) : isAdmin ? (
                    <button
                      onClick={() => setModalPlan(plan)}
                      disabled={upgradingPlan !== null}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white transition shadow-sm ${
                        isPro || isEnterprise
                          ? 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
                          : 'bg-slate-800 hover:bg-slate-700'
                      }`}
                    >
                      {upgradingPlan === plan.plan ? 'Switching Plan...' : `Select ${plan.name}`}
                    </button>
                  ) : (
                    <button
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" /> Admin Only
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Confirmation Modal */}
      {modalPlan && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              Confirm Subscription Upgrade
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
              You are about to switch <strong className="text-slate-700 dark:text-slate-200">{tenant?.name}</strong> to the{' '}
              <strong className="text-indigo-600 dark:text-indigo-400">{modalPlan.name}</strong> ({modalPlan.price}). Your new storage quota of{' '}
              <strong>{formatBytes(modalPlan.storageBytes)}</strong> will take effect immediately.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalPlan(null)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePlanUpgrade(modalPlan.plan)}
                disabled={upgradingPlan !== null}
                className="btn-primary text-xs flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                {upgradingPlan ? 'Activating...' : 'Confirm & Apply Plan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
