import type { Session } from '@supabase/supabase-js'
import { Navigate, Outlet } from 'react-router-dom'
import { NavBar } from './NavBar'

export function AppLayout({ session }: { session: Session | null }) {
  if (!session) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="dashboard">
      <NavBar email={session.user.email} />
      <main>
        <Outlet />
      </main>
    </div>
  )
}
