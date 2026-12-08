import { useAuth } from '../auth/AuthContext.jsx'
import DeanDashboard from './DeanDashboard.jsx'
import HodDashboard from './HodDashboard.jsx'

export default function RoleDashboard() {
  const { user } = useAuth()
  return user.role === 'dean' ? <DeanDashboard /> : <HodDashboard />
}
