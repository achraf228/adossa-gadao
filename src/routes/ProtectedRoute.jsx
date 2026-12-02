import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Loader } from '../components/common/StateBlock'

export default function ProtectedRoute({ requireAdmin = false }) {
  const { user, isAdmin, isLoading } = useAuth()

  if (isLoading) return <Loader className="min-h-[60vh]" />
  if (!user) return <Navigate to="/connexion" replace />
  if (requireAdmin && !isAdmin) return <Navigate to="/" replace />
  return <Outlet />
}
