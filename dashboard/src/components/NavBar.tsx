import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return isActive ? 'active' : ''
}

export function NavBar({ email }: { email: string | undefined }) {
  return (
    <header className="dashboard-header">
      <nav className="dashboard-nav">
        <NavLink to="/" end className={navLinkClass}>
          Dashboard
        </NavLink>
        <NavLink to="/gorusme-talebi" className={navLinkClass}>
          Görüşme Talebi
        </NavLink>
        <NavLink to="/randevu" className={navLinkClass}>
          Randevu
        </NavLink>
      </nav>
      <div className="dashboard-header-right">
        <span>{email}</span>
        <button onClick={() => supabase.auth.signOut()}>Çıkış yap</button>
      </div>
    </header>
  )
}
