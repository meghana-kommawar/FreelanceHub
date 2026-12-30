import { Navigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout.jsx'
import useAdminAuth from '../context/useAdminAuth.js'

export default function ProtectedAdminRoute({ children }) {
  const { admin, isLoading, sessionError } = useAdminAuth()

  if (isLoading) {
    return (
      <AuthLayout
        role="admin-session"
        formTitle="Checking administrator session"
        formSubtitle="Please wait while we verify your access."
      >
        <p role="status">Restoring your secure administrator session...</p>
      </AuthLayout>
    )
  }

  if (!admin || admin.role !== 'admin') {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={sessionError ? { sessionError } : undefined}
      />
    )
  }

  return children
}
