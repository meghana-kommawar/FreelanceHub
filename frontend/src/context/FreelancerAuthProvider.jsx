import { useCallback, useEffect, useMemo, useState } from 'react'
import freelancerAuthApi from '../services/freelancerAuthApi.js'
import FreelancerAuthContext from './FreelancerAuthContext.js'

function isApprovedFreelancer(freelancer) {
  return Boolean(
    freelancer &&
    freelancer.emailVerified === true &&
    freelancer.approvalStatus === 'approved',
  )
}

function FreelancerAuthProvider({ children }) {
  const [freelancer, setFreelancer] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function restoreSession() {
      try {
        const { data } = await freelancerAuthApi.get('/me')
        const account = data?.freelancer

        if (isMounted && data?.success === true && isApprovedFreelancer(account)) {
          setFreelancer({ ...account, role: 'freelancer' })
        }
      } catch (error) {
        if (!isMounted) return

        if (error?.response?.status === 403) {
          setSessionError(
            error.response?.data?.message ||
            'Your freelancer session is not authorized. Please sign in again.',
          )
        } else if (!error?.response && error?.request) {
          setSessionError(
            'Unable to verify your freelancer session. Check your connection and try again.',
          )
        } else if (error?.response?.status !== 401) {
          setSessionError(
            error?.response?.data?.message ||
            'Unable to verify your freelancer session. Please try again.',
          )
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    restoreSession()

    return () => {
      isMounted = false
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { data } = await freelancerAuthApi.post('/login', { email, password })

    if (data?.success !== true || !data.freelancer) {
      throw new Error(data?.message || 'Freelancer sign in failed.')
    }

    const account = data.freelancer
    if (isApprovedFreelancer(account)) {
      setFreelancer({ ...account, role: 'freelancer' })
      setSessionError('')
    } else {
      setFreelancer(null)
    }

    return account
  }, [])

  const signOut = useCallback(async () => {
    const { data } = await freelancerAuthApi.post('/logout')
    if (data?.success !== true) {
      throw new Error(data?.message || 'Freelancer sign out failed.')
    }

    setFreelancer(null)
    setSessionError('')
  }, [])

  const clearSession = useCallback(() => {
    setFreelancer(null)
    setSessionError('')
  }, [])
  const updateFreelancer = useCallback((account) => {
    setFreelancer((current) => ({ ...current, ...account, role: 'freelancer' }))
  }, [])

  const value = useMemo(() => ({
    freelancer,
    isLoading,
    sessionError,
    signIn,
    signOut,
    clearSession,
    updateFreelancer,
  }), [freelancer, isLoading, sessionError, signIn, signOut, clearSession, updateFreelancer])

  return (
    <FreelancerAuthContext.Provider value={value}>
      {children}
    </FreelancerAuthContext.Provider>
  )
}

export default FreelancerAuthProvider
