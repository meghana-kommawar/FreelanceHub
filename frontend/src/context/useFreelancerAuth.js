import { useContext } from 'react'
import FreelancerAuthContext from './FreelancerAuthContext.js'

export default function useFreelancerAuth() {
  const context = useContext(FreelancerAuthContext)

  if (!context) {
    throw new Error('useFreelancerAuth must be used within a FreelancerAuthProvider.')
  }

  return context
}
