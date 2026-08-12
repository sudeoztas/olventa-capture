import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabaseClient'
import { AuthForm } from './components/AuthForm'
import { WidgetsList } from './components/WidgetsList'
import { WidgetTemplateEditor } from './components/WidgetTemplateEditor'
import { AvailabilityManager } from './components/AvailabilityManager'
import { LeadsList } from './components/LeadsList'
import { AppointmentsList } from './components/AppointmentsList'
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

  if (!session) {
    return <AuthForm />
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <span>{session.user.email}</span>
        <button onClick={() => supabase.auth.signOut()}>Çıkış yap</button>
      </header>
      <main>
        <WidgetsList />
        <WidgetTemplateEditor />
        <AvailabilityManager />
        <h1>Lead'ler</h1>
        <LeadsList />
        <h1>Randevular</h1>
        <AppointmentsList />
      </main>
    </div>
  )
}

export default App
