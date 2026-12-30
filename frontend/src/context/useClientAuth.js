import { useContext } from 'react'
import AuthContext from './AuthContext.js'

export default function useClientAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useClientAuth must be used within an AuthProvider.')
  }

  return context
}
