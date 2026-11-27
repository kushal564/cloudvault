/**
 * Common formatting, percentage, and timezone-aware date utilities
 */

export const getBrowserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export const parseUtcDateInput = (dateInput) => {
  if (!dateInput) return null
  if (dateInput instanceof Date) return Number.isNaN(dateInput.getTime()) ? null : dateInput
  if (typeof dateInput === 'number') {
    const d = new Date(dateInput)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const str = String(dateInput).trim()
  if (!str) return null
  // If an ISO datetime string lacks an explicit zone offset, treat it as UTC instant
  const hasIsoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)
  const hasZoneOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(str)
  const normalized = hasIsoTime && !hasZoneOffset ? `${str}Z` : str
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export const GB = 1_000_000_000

/**
 * Formats storage consumption in decimal GB.
 * Examples:
 *   0 -> "0 GB"
 *   1,000,000 -> "0.001 GB"
 *   100,000,000 -> "0.1 GB"
 *   500,000,000 -> "0.5 GB"
 *   1,000,000,000 -> "1 GB"
 */
export const formatStorageGB = (bytes) => {
  if (!bytes || bytes === 0) return '0 GB'
  const num = Number(bytes)
  if (Number.isNaN(num) || num <= 0) return '0 GB'
  const storageInGB = num / GB
  if (storageInGB >= 1) {
    const formatted = storageInGB.toFixed(storageInGB % 1 === 0 ? 0 : 2)
    return `${Number(formatted)} GB`
  }
  let formatted = storageInGB.toFixed(3)
  if (parseFloat(formatted) === 0.0 && num > 0) {
    formatted = storageInGB.toFixed(6)
  }
  return `${parseFloat(formatted)} GB`
}

export const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1000
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  if (i < 0) return '0 B'
  const val = bytes / Math.pow(k, i)
  const precision = val % 1 === 0 ? 0 : (i >= 2 ? 2 : 1)
  return `${val.toFixed(precision)} ${sizes[i]}`
}

/**
 * Formats an authoritative UTC instant string in the user's browser local timezone.
 */
export const formatDate = (dateInput) => {
  if (!dateInput) return '—'
  try {
    const d = parseUtcDateInput(dateInput)
    if (!d) return String(dateInput)
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  } catch {
    return String(dateInput)
  }
}

/**
 * Formats a YYYY-MM-DD calendar date string without timezone-induced day shifts.
 */
export const formatCalendarDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') {
    return { shortLabel: '', dayName: 'Activity Date', fullDate: '—' }
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim())
  if (!match) {
    return { shortLabel: dateStr, dayName: 'Activity Date', fullDate: dateStr }
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const localDate = new Date(year, month - 1, day)
  return {
    shortLabel: `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`,
    dayName: new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(localDate),
    fullDate: new Intl.DateTimeFormat(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(localDate),
  }
}

export const formatPercent = (used, total) => {
  return formatUsagePercentage(null, used, total)
}

/**
 * Formats storage usage percentage consistently across Dashboard, Sidebar, and Account/Subscription views.
 * Prefers backend authoritative usagePercentage when supplied, avoiding integer truncation of small usage.
 */
export const formatUsagePercentage = (backendPct, usedBytes, maxBytes) => {
  const safeUsed = Number(usedBytes ?? 0)
  const safeMax = Number(maxBytes ?? 0)
  if (safeUsed <= 0 || safeMax <= 0) return '0%'

  const pct = typeof backendPct === 'number' && Number.isFinite(backendPct)
    ? backendPct
    : (safeUsed / safeMax) * 100

  if (pct <= 0) return '< 0.01%'
  if (pct < 0.01) return '< 0.01%'
  if (pct < 1) return `${pct.toFixed(2)}%`
  return `${Number(pct.toFixed(1))}%`
}

export const getProgressBarWidth = (backendPct, usedBytes, maxBytes) => {
  const safeUsed = Number(usedBytes ?? 0)
  const safeMax = Number(maxBytes ?? 0)
  if (safeUsed <= 0 || safeMax <= 0) return 0
  const pct = typeof backendPct === 'number' && Number.isFinite(backendPct)
    ? backendPct
    : (safeUsed / safeMax) * 100
  return Math.min(100, Math.max(pct, 1.5))
}
