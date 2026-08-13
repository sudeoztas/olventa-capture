import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Widget = {
  id: string
  businesses: { name: string }
}

const WIDGET_APP_URL = import.meta.env.VITE_WIDGET_APP_URL ?? 'http://localhost:5174'

export function WidgetsList() {
  const [widgets, setWidgets] = useState<Widget[] | null>(null)

  useEffect(() => {
    // widgets is publicly readable (the embed needs it with no session),
    // so RLS alone doesn't scope this to the signed-in owner. The
    // businesses!inner join does: it drops any widget whose business row
    // isn't visible under businesses RLS, instead of returning it with a
    // null business.
    supabase
      .from('widgets')
      .select('id, businesses!inner(name)')
      .then(({ data }) => {
        setWidgets((data as unknown as Widget[] | null) ?? [])
      })
  }, [])

  if (widgets === null) {
    return null
  }

  if (widgets.length === 0) {
    return null
  }

  return (
    <section className="widgets-list">
      <h2>Widget'larım</h2>
      <ul>
        {widgets.map((widget) => (
          <li key={widget.id}>
            {widget.businesses.name} —{' '}
            <a href={`${WIDGET_APP_URL}/?widgetId=${widget.id}`} target="_blank" rel="noreferrer">
              test formunu aç
            </a>{' '}
            <code>{widget.id}</code>
          </li>
        ))}
      </ul>
    </section>
  )
}
