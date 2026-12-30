import { useCallback, useEffect, useMemo, useState } from 'react'
import adminApi from '../services/adminApi.js'
import AdminAuthContext from './AdminAuthContext.js'

export default function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true

    async function restoreSession() {
      const token = sessionStorage.getItem('freelancehub_admin_token')
      const storedAdmin = sessionStorage.getItem('freelancehub_admin')

      if (!token) {
        if (active) setIsLoading(false)
        return
      }

      try {
        const { data } = await adminApi.get('/dashboard')
        if (data?.success !== true) throw new Error('Admin session could not be verified.')

        let restoredAdmin = null
        if (storedAdmin) {
          try {
            restoredAdmin = JSON.parse(storedAdmin)
          } catch {
            restoredAdmin = null
          }
        }

        if (active) {
          setAdmin(restoredAdmin?.role === 'admin'
            ? restoredAdmin
            : { name: 'Administrator', email: '', role: 'admin' })
          setSessionError('')
        }
      } catch (error) {
        if (!active) return
        sessionStorage.removeItem('freelancehub_admin_token')
        sessionStorage.removeItem('freelancehub_admin')
        setAdmin(null)
        setSessionError(
          error?.response?.status === 401
            ? 'Your administrator session has expired. Please sign in again.'
            : error?.response?.data?.message || 'Unable to verify your administrator session.',
        )
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void restoreSession()
    return () => { active = false }
  }, [])

  useEffect(() => {
    const handleExpiredSession = () => {
      sessionStorage.removeItem('freelancehub_admin_token')
      sessionStorage.removeItem('freelancehub_admin')
      setAdmin(null)
      setSessionError('Your administrator session has expired. Please sign in again.')
    }
    const interceptorId = adminApi.interceptors.response.use(
      (response) => response,
      (error) => {
        const requestUrl = error.config?.url || ''
        const isPublicAdminRequest = /\/(?:login|forgot-password|reset-password)$/.test(requestUrl)
        if (
          error.response?.status === 401 &&
          !isPublicAdminRequest &&
          sessionStorage.getItem('freelancehub_admin_token')
        ) {
          window.dispatchEvent(new Event('freelancehub:admin-session-expired'))
        }
        return Promise.reject(error)
      },
    )
    window.addEventListener('freelancehub:admin-session-expired', handleExpiredSession)
    return () => {
      adminApi.interceptors.response.eject(interceptorId)
      window.removeEventListener('freelancehub:admin-session-expired', handleExpiredSession)
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { data } = await adminApi.post('/login', { email, password })
    if (data?.success !== true || typeof data.token !== 'string' || data.admin?.role !== 'admin') {
      throw new Error(data?.message || 'Administrator sign-in failed.')
    }

    sessionStorage.setItem('freelancehub_admin_token', data.token)
    sessionStorage.setItem('freelancehub_admin', JSON.stringify(data.admin))
    setAdmin(data.admin)
    setSessionError('')
    return data.admin
  }, [])

  const signOut = useCallback(() => {
    sessionStorage.removeItem('freelancehub_admin_token')
    sessionStorage.removeItem('freelancehub_admin')
    setAdmin(null)
    setSessionError('')
  }, [])
  const logout = useCallback(async () => {
    const { data } = await adminApi.post('/logout')
    if (data?.success !== true) throw new Error(data?.message || 'Administrator could not be signed out.')
    signOut()
  }, [signOut])
  const updateAdmin = useCallback((account) => {
    setAdmin((current) => ({ ...current, ...account, role: 'admin' }))
  }, [])

  const value = useMemo(() => ({
    admin,
    isLoading,
    sessionError,
    signIn,
    signOut,
    logout,
    updateAdmin,
  }), [admin, isLoading, sessionError, signIn, signOut, logout, updateAdmin])

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  )
}
