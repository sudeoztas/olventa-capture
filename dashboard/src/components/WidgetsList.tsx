import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Widget = {
  id: string
  businesses: { name: string } | null
}

const WIDGET_APP_URL = import.meta.env.VITE_WIDGET_APP_URL ?? 'http://localhost:5173'

export function WidgetsList() {
  const [widgets, setWidgets] = useState<Widget[] | null>(null)

  useEffect(() => {
    // RLS scopes businesses (and the join) to the signed-in owner.
    supabase
      .from('widgets')
      .select('id, businesses(name)')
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
            {widget.businesses?.name ?? 'İşletme'} —{' '}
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
