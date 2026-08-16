import type { Session } from '@supabase/supabase-js'
import { Navigate, Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'

export function AppLayout({ session }: { session: Session | null }) {
  if (!session) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="app-shell">
      <Sidebar email={session.user.email} />
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
