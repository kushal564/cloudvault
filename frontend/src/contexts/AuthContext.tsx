import React, { createContext, useContext, useState, useEffect } from 'react'
import { authApi } from '../lib/api'

export interface User {
  id: string
  email: string
  fullName: string
  firstName?: string
  lastName?: string
  role: 'ADMIN' | 'EMPLOYEE' | 'VIEWER' | 'USER'
  createdAt?: string
}

export interface Tenant {
  id: string
  name: string
  slug: string
  plan: 'FREE' | 'PRO' | 'ENTERPRISE'
  storageQuotaBytes: number
  storageUsedBytes: number
}

interface AuthContextType {
  user: User | null
  tenant: Tenant | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (token: string, refreshToken: string, user: User, tenant: Tenant) => void
  logout: () => void
  refreshUserData: () => Promise<void>
  updateUser: (updated: Partial<User>) => void
  updateTenant: (updated: Partial<Tenant>) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [token, setToken] = useState<string | null>(localStorage.getItem('cv_token'))
  const [isLoading, setIsLoading] = useState(true)

  const normalizeUser = (u: any): User => {
    let fullName = u.fullName || ''
    if (!fullName && (u.firstName || u.lastName)) {
      fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim()
    }
    if (!fullName) fullName = u.email?.split('@')[0] || 'User'

    const parts = fullName.split(' ')
    const firstName = u.firstName || parts[0] || ''
    const lastName = u.lastName || (parts.length > 1 ? parts.slice(1).join(' ') : '')

    return {
      id: u.id,
      email: u.email,
      fullName,
      firstName,
      lastName,
      role: u.role || 'USER',
      createdAt: u.createdAt,
    }
  }

  const fetchCurrentUser = async () => {
    try {
      const res = await authApi.me()
      if (res.data?.success && res.data?.data) {
        setUser(normalizeUser(res.data.data.user))
        setTenant(res.data.data.tenant)
      }
    } catch {
      localStorage.removeItem('cv_token')
      localStorage.removeItem('cv_refresh')
      setToken(null)
      setUser(null)
      setTenant(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (token) {
      fetchCurrentUser()
    } else {
      setIsLoading(false)
    }
  }, [token])

  const login = (newToken: string, refreshToken: string, newUser: any, newTenant: Tenant) => {
    localStorage.setItem('cv_token', newToken)
    localStorage.setItem('cv_refresh', refreshToken)
    setToken(newToken)
    setUser(normalizeUser(newUser))
    setTenant(newTenant)
  }

  const logout = () => {
    authApi.logout().catch(() => {})
    localStorage.removeItem('cv_token')
    localStorage.removeItem('cv_refresh')
    setToken(null)
    setUser(null)
    setTenant(null)
  }

  const refreshUserData = async () => {
    await fetchCurrentUser()
  }

  const updateUser = (updated: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : null))
  }

  const updateTenant = (updated: Partial<Tenant>) => {
    setTenant((prev) => (prev ? { ...prev, ...updated } : null))
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        login,
        logout,
        refreshUserData,
        updateUser,
        updateTenant,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
