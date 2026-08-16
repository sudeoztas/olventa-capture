import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useBusinessContext } from '../lib/BusinessContext'
import { sectorMotifFragments } from '../lib/sectorMotifs'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return 'nav-item' + (isActive ? ' active' : '')
}

export function Sidebar({ email }: { email: string | undefined }) {
  const initials = (email ?? '?').slice(0, 2).toUpperCase()
  const { selectedBusiness } = useBusinessContext()
  const [fragA, fragB, fragC] = sectorMotifFragments(selectedBusiness?.templateName)

  return (
    <aside className="sidebar">
      <div className="brand">
        {fragA && <div className="sidebar-frag sidebar-frag-brand">{fragA}</div>}
        <svg className="brand-mark" width="28" height="28" viewBox="0 0 30 30" fill="none">
          <circle cx="11" cy="11" r="7" fill="#99CDD8" opacity="0.92" />
          <circle cx="19" cy="11" r="7" fill="#F3C3B2" opacity="0.92" />
          <circle cx="15" cy="18" r="7" fill="#DAEBE3" opacity="0.92" />
        </svg>
      </div>

      <nav className="nav">
        <NavLink to="/" end className={navLinkClass}>
          {fragB && <div className="sidebar-frag sidebar-frag-right">{fragB}</div>}
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="2" y="2" width="6" height="6" rx="2" stroke="currentColor" strokeWidth="1.8" />
            <rect x="10" y="2" width="6" height="6" rx="2" stroke="currentColor" strokeWidth="1.8" />
            <rect x="2" y="10" width="6" height="6" rx="2" stroke="currentColor" strokeWidth="1.8" />
            <rect x="10" y="10" width="6" height="6" rx="2" stroke="currentColor" strokeWidth="1.8" />
          </svg>
          <span className="icon-tooltip">Genel Bakış</span>
        </NavLink>
        <NavLink to="/gorusme-talebi" className={navLinkClass}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M3 4.5h12M3 9h12M3 13.5h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="icon-tooltip">Görüşme Talebi</span>
        </NavLink>
        <NavLink to="/randevu" className={navLinkClass}>
          {fragA && <div className="sidebar-frag sidebar-frag-left">{fragA}</div>}
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="2.5" y="3.5" width="13" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M2.5 7.5h13M6 2v3M12 2v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="icon-tooltip">Randevu</span>
        </NavLink>
        <NavLink to="/widget-ayarlari" className={navLinkClass}>
          {fragB && <div className="sidebar-frag sidebar-frag-right">{fragB}</div>}
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="2.6" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M9 2.6v1.7M9 13.7v1.7M15.4 9h-1.7M4.3 9H2.6M13.2 4.8l-1.2 1.2M6 12l-1.2 1.2M13.2 13.2 12 12M6 6 4.8 4.8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="icon-tooltip">Widget Ayarları</span>
        </NavLink>
      </nav>

      <button type="button" className="sidebar-foot" onClick={() => supabase.auth.signOut()}>
        {fragC && <div className="sidebar-frag sidebar-frag-avatar">{fragC}</div>}
        <div className="avatar-chip">{initials}</div>
        <div className="icon-tooltip sidebar-foot-tooltip">
          <strong>Çıkış yap</strong>
          <span>{email}</span>
        </div>
      </button>
    </aside>
  )
}
