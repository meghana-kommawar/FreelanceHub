import { Navigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout.jsx'
import useClientAuth from '../context/useClientAuth.js'

function ProtectedRoute({ children, requiredRole = 'client' }) {
  const { client, isLoading, sessionError } = useClientAuth()

  if (isLoading) {
    return (
      <AuthLayout
        role="client-session"
        formTitle="Checking your session"
        formSubtitle="Please wait while we verify your client account."
      >
        <p role="status">Restoring your secure session...</p>
      </AuthLayout>
    )
  }

  if (!client || client.role !== requiredRole) {
    return (
      <Navigate
        to="/client/login"
        replace
        state={sessionError ? { sessionError } : undefined}
      />
    )
  }

  return children
}

export default ProtectedRoute