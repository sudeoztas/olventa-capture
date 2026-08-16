import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabaseClient'
import { AuthForm } from './components/AuthForm'
import { AppLayout } from './components/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LeadsPage } from './pages/LeadsPage'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { WidgetSettingsPage } from './pages/WidgetSettingsPage'
import './App.css'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => subscription.subscription.unsubscribe()
  }, [])

  if (loading) {
    return null
  }

  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <AuthForm />} />
      <Route element={<AppLayout session={session} />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/gorusme-talebi" element={<LeadsPage />} />
        <Route path="/randevu" element={<AppointmentsPage />} />
        <Route path="/widget-ayarlari" element={<WidgetSettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
