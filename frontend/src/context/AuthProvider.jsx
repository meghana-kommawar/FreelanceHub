import { useCallback, useEffect, useState } from 'react'
import AuthContext from './AuthContext.js'
import clientAuthApi from '../services/clientAuthApi.js'

function getSessionErrorMessage(error) {
  const status = error?.response?.status
  const message = error?.response?.data?.message

  if (status === 403 || status === 429) {
    return message || 'Your client session could not be restored.'
  }

  if (!error?.response) {
    return 'Unable to verify your saved session. Check your connection and try again.'
  }

  return message || 'Your client session could not be restored.'
}

function withClientRole(client) {
  return { ...client, role: 'client' }
}

export function AuthProvider({ children }) {
  const [client, setClient] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true

    async function restoreSession() {
      try {
        const { data } = await clientAuthApi.get('/me')

        if (data?.success !== true || !data.client || typeof data.client !== 'object') {
          throw new Error(data?.message || 'The client session response was invalid.')
        }

        if (active) {
          setClient(withClientRole(data.client))
          setSessionError('')
        }
      } catch (error) {
        if (!active) return

        setClient(null)
        setSessionError(
          error?.response?.status === 401 ? '' : getSessionErrorMessage(error),
        )
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void restoreSession()

    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { data } = await clientAuthApi.post('/login', { email, password })

    if (data?.success !== true || !data.client || typeof data.client !== 'object') {
      throw new Error(data?.message || 'FreelanceHub could not complete the sign-in.')
    }

    const signedInClient = withClientRole(data.client)
    setClient(signedInClient)
    setSessionError('')
    return signedInClient
  }, [])

  const signOut = useCallback(async () => {
    const { data } = await clientAuthApi.post('/logout')

    if (data?.success !== true) {
      throw new Error(data?.message || 'FreelanceHub could not end this session.')
    }

    setClient(null)
    setSessionError('')
  }, [])

  const clearClientSession = useCallback(() => {
    setClient(null)
    setSessionError('')
  }, [])
  const updateClient = useCallback((account) => {
    setClient(withClientRole(account))
  }, [])

  return (
    <AuthContext.Provider
      value={{ client, isLoading, sessionError, signIn, signOut, clearClientSession, updateClient }}
    >
      {children}
    </AuthContext.Provider>
  )
}
