import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Attach JWT or API key on every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('cv_token')
  const apiKey = localStorage.getItem('cv_api_key')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  } else if (apiKey) {
    config.headers['X-API-Key'] = apiKey
  }
  return config
})

// Auto-refresh on 401
let isRefreshing = false
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(p => (error ? p.reject(error) : p.resolve(token!)))
  failedQueue = []
}

api.interceptors.response.use(
  r => r,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`
          return api(original)
        })
      }
      original._retry = true
      isRefreshing = true
      const refreshToken = localStorage.getItem('cv_refresh')
      if (!refreshToken) {
        window.location.href = '/login'
        return Promise.reject(error)
      }
      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken })
        localStorage.setItem('cv_token', data.data.accessToken)
        localStorage.setItem('cv_refresh', data.data.refreshToken)
        api.defaults.headers.common.Authorization = `Bearer ${data.data.accessToken}`
        processQueue(null, data.data.accessToken)
        original.headers.Authorization = `Bearer ${data.data.accessToken}`
        return api(original)
      } catch (err) {
        processQueue(err, null)
        localStorage.clear()
        window.location.href = '/login'
        return Promise.reject(err)
      } finally {
        isRefreshing = false
      }
    }
    return Promise.reject(error)
  }
)

// ============================================================
// Auth
// ============================================================
export const authApi = {
  register: (data: {
    email: string
    password: string
    fullName: string
    companyName: string
  }) => api.post('/auth/register', data),
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
}

// ============================================================
// Files
// ============================================================
export const filesApi = {
  list: (params?: { page?: number; size?: number; query?: string; folderId?: string; rootOnly?: boolean; contentType?: string }) =>
    api.get('/files', { params }),
  get: (id: string) => api.get(`/files/${id}`),
  download: (id: string) => api.get(`/files/${id}/download`),
  update: (id: string, data: { filename?: string; folderId?: string }) =>
    api.patch(`/files/${id}`, data),
  delete: (id: string) => api.delete(`/files/${id}`),
  restore: (id: string) => api.post(`/files/${id}/restore`),
}

// ============================================================
// Uploads
// ============================================================
export const uploadsApi = {
  initiate: (data: {
    filename: string
    contentType: string
    fileSize: number
    folderId?: string
    existingFileId?: string
  }) => api.post('/uploads/initiate', data),
  getSession: (id: string) => api.get(`/uploads/${id}`),
  listSessions: (params?: { status?: string }) => api.get('/uploads', { params }),
  getPartUrl: (id: string, partNumber: number) =>
    api.get(`/uploads/${id}/parts/${partNumber}/url`),
  recordPart: (id: string, data: { partNumber: number; etag: string; size: number }) =>
    api.post(`/uploads/${id}/parts`, data),
  complete: (id: string, data: { checksum?: string }) =>
    api.post(`/uploads/${id}/complete`, data),
  cancel: (id: string) => api.post(`/uploads/${id}/cancel`),
}

// ============================================================
// Folders
// ============================================================
export const foldersApi = {
  list: (params?: { parentFolderId?: string }) => api.get('/folders', { params }),
  listAll: () => api.get('/folders/all'),
  get: (id: string) => api.get(`/folders/${id}`),
  create: (data: { name: string; parentFolderId?: string }) => api.post('/folders', data),
  update: (id: string, data: { name: string }) => api.patch(`/folders/${id}`, data),
  delete: (id: string) => api.delete(`/folders/${id}`),
}

// ============================================================
// Versions
// ============================================================
export const versionsApi = {
  list: (fileId: string) => api.get(`/files/${fileId}/versions`),
  initiateNew: (data: { fileId: string; filename: string; contentType: string; fileSize: number }) =>
    api.post('/versions/initiate', data),
  commit: (data: { uploadSessionId: string; checksum?: string }) =>
    api.post('/versions/commit', data),
  restore: (versionId: string) => api.post(`/versions/${versionId}/restore`),
}

// ============================================================
// Sharing
// ============================================================
export const sharingApi = {
  create: (fileId: string, data: { expiresAt?: string; password?: string; downloadLimit?: number }) =>
    api.post(`/files/${fileId}/share`, data),
  list: () => api.get('/shares'),
  revoke: (id: string) => api.delete(`/shares/${id}`),
  publicDetails: (token: string) => api.get(`/shares/public/${token}`),
  publicAccess: (token: string, password?: string) =>
    api.post(`/shares/public/${token}/access`, { password }),
  publicDownload: (token: string, password?: string) =>
    api.get(`/shares/public/${token}/download`, { params: { password } }),
}

// ============================================================
// API Keys
// ============================================================
export const apiKeysApi = {
  list: () => api.get('/api-keys'),
  create: (data: { name: string; expiresAt?: string }) => api.post('/api-keys', data),
  revoke: (id: string) => api.patch(`/api-keys/${id}/revoke`),
  delete: (id: string) => api.delete(`/api-keys/${id}`),
}

// ============================================================
// Webhooks
// ============================================================
export const webhooksApi = {
  listEndpoints: () => api.get('/webhooks'),
  createEndpoint: (data: { url: string; events: string[]; description?: string }) =>
    api.post('/webhooks', data),
  deleteEndpoint: (id: string) => api.delete(`/webhooks/${id}`),
  listDeliveries: (endpointId: string) => api.get(`/webhooks/${endpointId}/deliveries`),
}

// ============================================================
// Storage / Quota & Analytics
// ============================================================
export const storageApi = {
  usage: () => api.get('/storage/usage'),
  analytics: () => api.get('/storage/analytics'),
}

export const analyticsApi = {
  uploadActivity: (days: number = 7) => api.get('/analytics/upload-activity', { params: { days } }),
}

// ============================================================
// Lifecycle
// ============================================================
export const lifecycleApi = {
  listPolicies: () => api.get('/lifecycle/policies'),
  createPolicy: (data: { name: string; retentionDays: number; applyToContentTypes?: string[] }) =>
    api.post('/lifecycle/policies', data),
  deletePolicy: (id: string) => api.delete(`/lifecycle/policies/${id}`),
  recycleBin: () => api.get('/lifecycle/recycle-bin'),
  restore: (fileId: string) => api.post(`/lifecycle/files/${fileId}/restore`),
  purge: (fileId: string) => api.delete(`/lifecycle/files/${fileId}/purge`),
}

// ============================================================
// AI Assistant
// ============================================================
export const aiApi = {
  chat: (data: { question: string; sessionId?: string }) => api.post('/ai/chat', data),
  status: () => api.get('/ai/status'),
  sessions: () => api.get('/ai/chat/sessions'),
  session: (id: string) => api.get(`/ai/chat/sessions/${id}`),
}

// ============================================================
// Audit
// ============================================================
export const auditApi = {
  list: (params?: { page?: number; size?: number; action?: string }) =>
    api.get('/audit-logs', { params }),
}

// ============================================================
// User Profile & Settings
// ============================================================
export const userApi = {
  getProfile: () => api.get('/user/profile'),
  updateProfile: (data: { fullName: string }) => api.put('/user/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/user/password', data),
}

// ============================================================
// Tenant Administration & Subscriptions (Admin only for management)
// ============================================================
export const tenantApi = {
  listUsers: () => api.get('/tenant/users'),
  inviteUser: (data: { email: string; fullName: string; role: string; temporaryPassword?: string }) =>
    api.post('/tenant/users/invite', data),
  updateUserRole: (userId: string, role: string) =>
    api.patch(`/tenant/users/${userId}/role`, { role }),
  updateUserStatus: (userId: string, status: string) =>
    api.patch(`/tenant/users/${userId}/status`, { status }),
  removeUser: (userId: string) => api.delete(`/tenant/users/${userId}`),
  getSubscription: () => api.get('/tenant/subscription'),
  updateSubscription: (plan: string) => api.patch('/tenant/subscription', { plan }),
}
