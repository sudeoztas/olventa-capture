import type { Session } from '@supabase/supabase-js'
import { Navigate, Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { BusinessSwitcher } from './BusinessSwitcher'
import { BusinessProvider } from '../lib/BusinessContext'

export function AppLayout({ session }: { session: Session | null }) {
  if (!session) {
    return <Navigate to="/login" replace />
  }

  return (
    <BusinessProvider>
      <div className="app-shell">
        <Sidebar email={session.user.email} />
        <main className="main">
          <div className="topbar">
            <BusinessSwitcher />
          </div>
          <Outlet />
        </main>
      </div>
    </BusinessProvider>
  )
}
