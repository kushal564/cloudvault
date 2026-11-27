import axios from 'axios'
import { getBrowserTimeZone } from '../utils/formatters'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const resolveStorageUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url
  }
  const apiBase = import.meta.env.VITE_API_BASE_URL || ''
  if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
    try {
      const origin = new URL(apiBase).origin
      return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
    } catch {
      return url
    }
  }
  return url
}

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Attach JWT access token and reporting timezone to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cv_token')
  const apiKey = localStorage.getItem('cv_api_key')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  } else if (apiKey) {
    config.headers['X-API-Key'] = apiKey
  }
  const tz = getBrowserTimeZone()
  if (tz) {
    config.headers['X-Timezone'] = tz
  }
  return config
})

// Auto-refresh access token on HTTP 401
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = localStorage.getItem('cv_refresh')
      if (!refreshToken) {
        localStorage.removeItem('cv_token')
        localStorage.removeItem('cv_refresh')
        window.location.href = '/login'
        return Promise.reject(error)
      }

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken })
        const newToken = data.data.accessToken
        const newRefresh = data.data.refreshToken
        localStorage.setItem('cv_token', newToken)
        if (newRefresh) {
          localStorage.setItem('cv_refresh', newRefresh)
        }
        api.defaults.headers.common.Authorization = `Bearer ${newToken}`
        processQueue(null, newToken)
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      } catch (refreshErr) {
        processQueue(refreshErr, null)
        localStorage.removeItem('cv_token')
        localStorage.removeItem('cv_refresh')
        window.location.href = '/login'
        return Promise.reject(refreshErr)
      } finally {
        isRefreshing = false
      }
    }
    return Promise.reject(error)
  }
)

// ============================================================
// Auth APIs
// ============================================================
export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
}

// ============================================================
// Files APIs
// ============================================================
export const filesApi = {
  list: (params) => api.get('/files', { params }),
  get: (id) => api.get(`/files/${id}`),
  download: (id) => api.get(`/files/${id}/download`),
  preview: (id) => api.get(`/files/${id}/preview`),
  update: (id, payload) => api.patch(`/files/${id}`, payload),
  delete: (id) => api.delete(`/files/${id}`),
}

// ============================================================
// Folders APIs
// ============================================================
export const foldersApi = {
  list: (params) => api.get('/folders', { params }),
  listAll: () => api.get('/folders/all'),
  get: (id) => api.get(`/folders/${id}`),
  create: (payload) => api.post('/folders', payload),
  update: (id, payload) => api.patch(`/folders/${id}`, payload),
  delete: (id) => api.delete(`/folders/${id}`),
}

// ============================================================
// Uploads APIs
// ============================================================
export const uploadsApi = {
  initiate: (payload) => api.post('/uploads/initiate', payload),
  getSession: (id) => api.get(`/uploads/${id}`),
  listSessions: () => api.get('/uploads'),
  getPartUrl: (id, partNumber) => api.get(`/uploads/${id}/parts/${partNumber}/url`),
  recordPart: (id, params) => api.post(`/uploads/${id}/parts`, null, { params }),
  complete: (id, payload) => api.post(`/uploads/${id}/complete`, payload || {}),
  cancel: (id) => api.post(`/uploads/${id}/cancel`),
}

// ============================================================
// Sharing APIs
// ============================================================
export const sharingApi = {
  create: (fileId, payload) => api.post(`/files/${fileId}/share`, payload),
  list: () => api.get('/shares'),
  revoke: (id) => api.delete(`/shares/${id}`),
  publicDetails: (token, password) => api.get(`/shares/public/${token}`, { params: { password } }),
  publicAccess: (token, password) => api.post(`/shares/public/${token}/access`, { password }),
  publicDownload: (token, password) => api.get(`/shares/public/${token}/download`, { params: { password } }),
}

// ============================================================
// Storage & Analytics APIs
// ============================================================
export const storageApi = {
  usage: () => api.get('/storage/usage'),
  analytics: (timezone = getBrowserTimeZone()) => api.get('/storage/analytics', { params: { timezone } }),
  status: () => api.get('/storage/status'),
}

export const analyticsApi = {
  uploadActivity: (days = 7, timezone = getBrowserTimeZone()) =>
    api.get('/analytics/upload-activity', { params: { days, timezone } }),
}

// ============================================================
// AI Assistant APIs (RAG)
// ============================================================
export const aiApi = {
  chat: (payload) => api.post('/ai/chat', payload),
  status: () => api.get('/ai/status'),
  listSessions: () => api.get('/ai/chat/sessions'),
  getSession: (id) => api.get(`/ai/chat/sessions/${id}`),
}

// ============================================================
// File Versions APIs
// ============================================================
export const versionsApi = {
  list: (fileId) => api.get(`/files/${fileId}/versions`),
  initiate: (fileId, payload) => api.post(`/files/${fileId}/versions/initiate`, payload),
  commit: (fileId, payload) => api.post(`/files/${fileId}/versions/commit`, payload),
  restore: (fileId, versionNumber) => api.post(`/files/${fileId}/versions/${versionNumber}/restore`),
  download: (fileId, versionNumber) => api.get(`/files/${fileId}/versions/${versionNumber}/download`),
}

// ============================================================
// API Keys APIs
// ============================================================
export const apiKeysApi = {
  list: () => api.get('/api-keys'),
  create: (payload) => api.post('/api-keys', payload),
  revoke: (id) => api.patch(`/api-keys/${id}/revoke`),
  delete: (id) => api.delete(`/api-keys/${id}`),
}

// ============================================================
// Webhooks APIs
// ============================================================
export const webhooksApi = {
  list: () => api.get('/webhooks'),
  create: (payload) => api.post('/webhooks', payload),
  delete: (id) => api.delete(`/webhooks/${id}`),
  deliveries: (id, params) => api.get(`/webhooks/${id}/deliveries`, { params }),
  test: (id) => api.post(`/webhooks/${id}/test`),
}

// ============================================================
// Lifecycle & Recycle Bin APIs
// ============================================================
export const lifecycleApi = {
  listPolicies: () => api.get('/lifecycle/policies'),
  createPolicy: (payload) => api.post('/lifecycle/policies', payload),
  deletePolicy: (id) => api.delete(`/lifecycle/policies/${id}`),
  recycleBin: () => api.get('/lifecycle/recycle-bin'),
  restore: (fileId) => api.post(`/lifecycle/recycle-bin/${fileId}/restore`),
  purge: (fileId) => api.delete(`/lifecycle/recycle-bin/${fileId}`),
}

// ============================================================
// Audit Logs APIs
// ============================================================
export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }),
}

// ============================================================
// Tenant & User Management APIs
// ============================================================
export const tenantApi = {
  listUsers: () => api.get('/tenant/users'),
  inviteUser: (payload) => api.post('/tenant/users/invite', payload),
  updateUserRole: (userId, payload) => api.patch(`/tenant/users/${userId}/role`, payload),
  updateUserStatus: (userId, payload) => api.patch(`/tenant/users/${userId}/status`, payload),
  removeUser: (userId) => api.delete(`/tenant/users/${userId}`),
  getSubscription: () => api.get('/tenant/subscription'),
  updateSubscription: (payload) => api.patch('/tenant/subscription', payload),
  getDetails: () => api.get('/tenant/details'),
  updateDetails: (payload) => api.patch('/tenant/details', payload),
}

// ============================================================
// Personal User Profile APIs
// ============================================================
export const userApi = {
  getProfile: () => api.get('/user/profile'),
  updateProfile: (payload) => api.put('/user/profile', payload),
  changePassword: (payload) => api.put('/user/password', payload),
}
