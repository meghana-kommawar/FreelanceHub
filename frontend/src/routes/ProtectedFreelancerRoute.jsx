import { Navigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout.jsx'
import useFreelancerAuth from '../context/useFreelancerAuth.js'

function ProtectedFreelancerRoute({ children }) {
  const { freelancer, isLoading, sessionError } = useFreelancerAuth()

  if (isLoading) {
    return (
      <AuthLayout
        role="freelancer-session"
        formTitle="Checking your session"
        formSubtitle="Please wait while we verify your freelancer account."
      >
        <p role="status">Restoring your secure freelancer session...</p>
      </AuthLayout>
    )
  }

  if (
    freelancer?.role !== 'freelancer' ||
    freelancer?.emailVerified !== true ||
    freelancer?.approvalStatus !== 'approved'
  ) {
    return (
      <Navigate
        to="/freelancer/login"
        replace
        state={sessionError ? { sessionError } : undefined}
      />
    )
  }

  return children
}

export default ProtectedFreelancerRoute
