import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Widget = {
  id: string
  config: { templateName?: string } | null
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
      .select('id, config, businesses!inner(name)')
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
    <div className="panel tint-mint">
      <div className="panel-head">
        <h3>Widget Listesi</h3>
      </div>
      {widgets.map((widget) => (
        <a
          className="widget-row"
          key={widget.id}
          href={`${WIDGET_APP_URL}/?widgetId=${widget.id}`}
          target="_blank"
          rel="noreferrer"
        >
          <span className="widget-dot" />
          <div className="widget-row-info">
            <strong>{widget.businesses.name}</strong>
            <span>test formunu aç ↗ · {widget.id}</span>
          </div>
          <span className="template-tag">{widget.config?.templateName ?? 'Özel'}</span>
        </a>
      ))}
    </div>
  )
}
