import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authApi, storageApi } from '../services/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [tenant, setTenant] = useState(null)
  const [storageUsage, setStorageUsage] = useState(null)
  const [token, setToken] = useState(localStorage.getItem('cv_token'))
  const [isLoading, setIsLoading] = useState(true)

  const normalizeUser = (u) => {
    if (!u) return null
    let fullName = u.fullName || ''
    if (!fullName && (u.firstName || u.lastName)) {
      fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim()
    }
    if (!fullName) fullName = u.email?.split('@')[0] || 'User'

    return {
      id: u.id,
      email: u.email,
      fullName,
      role: u.role || 'USER',
      tenantId: u.tenantId,
      tenantName: u.tenantName,
      createdAt: u.createdAt,
    }
  }

  const refreshStorageUsage = useCallback(async () => {
    if (!localStorage.getItem('cv_token')) return null
    try {
      const res = await storageApi.usage()
      if (res.data?.success && res.data?.data) {
        const usageData = res.data.data
        setStorageUsage(usageData)
        setTenant((prev) =>
          prev
            ? {
                ...prev,
                storageUsedBytes: usageData.usedStorageBytes,
                storageQuotaBytes: usageData.maxStorageBytes,
                usagePercentage: usageData.usagePercentage,
              }
            : prev
        )
        return usageData
      }
    } catch (err) {
      console.warn('Failed to refresh storage usage:', err?.message)
    }
    return null
  }, [])

  const fetchCurrentUser = async () => {
    try {
      const [meRes, usageRes] = await Promise.allSettled([
        authApi.me(),
        storageApi.usage(),
      ])

      if (meRes.status === 'fulfilled' && meRes.value?.data?.success && meRes.value?.data?.data) {
        const fetchedUser = normalizeUser(meRes.value.data.data.user)
        let fetchedTenant = meRes.value.data.data.tenant

        if (usageRes.status === 'fulfilled' && usageRes.value?.data?.data) {
          const usageData = usageRes.value.data.data
          setStorageUsage(usageData)
          if (fetchedTenant) {
            fetchedTenant = {
              ...fetchedTenant,
              storageUsedBytes: usageData.usedStorageBytes,
              storageQuotaBytes: usageData.maxStorageBytes,
              usagePercentage: usageData.usagePercentage,
            }
          }
        }

        setUser(fetchedUser)
        setTenant(fetchedTenant)
      } else {
        throw new Error('Failed to load user profile')
      }
    } catch (err) {
      console.warn('Authentication check failed:', err?.message)
      localStorage.removeItem('cv_token')
      localStorage.removeItem('cv_refresh')
      setToken(null)
      setUser(null)
      setTenant(null)
      setStorageUsage(null)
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

  const login = (newToken, refreshToken, newUser, newTenant) => {
    localStorage.setItem('cv_token', newToken)
    if (refreshToken) {
      localStorage.setItem('cv_refresh', refreshToken)
    }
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
    setStorageUsage(null)
  }

  const refreshUserData = async () => {
    await fetchCurrentUser()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        storageUsage,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        login,
        logout,
        refreshUserData,
        refreshStorageUsage,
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
