import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'
import { reportSize } from './lib/embedResize'
import './App.css'

type WidgetConfig = {
  title?: string
  submitLabel?: string
}

type Widget = {
  id: string
  config: WidgetConfig
}

// Falls back to the M1 seed widget (supabase/seed.sql) so the page works
// standalone without ?widgetId= until M2 adds the real embed flow.
const DEFAULT_WIDGET_ID = import.meta.env.VITE_DEFAULT_WIDGET_ID as string | undefined

function getWidgetId(): string | undefined {
  const params = new URLSearchParams(window.location.search)
  return params.get('widgetId') ?? DEFAULT_WIDGET_ID
}

function App() {
  const widgetId = getWidgetId()
  const [widget, setWidget] = useState<Widget | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!widgetId) {
      setLoadError('widgetId eksik. ?widgetId= ile ver ya da VITE_DEFAULT_WIDGET_ID tanımla.')
      return
    }

    supabase
      .from('widgets')
      .select('id, config')
      .eq('id', widgetId)
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          setLoadError('Widget bulunamadı.')
          return
        }
        setWidget(data as Widget)
      })
  }, [widgetId])

  // Report content height whenever it changes (state transitions between
  // form/error/success all resize the page) so the embedding iframe can
  // track it, and once more on mount to size the initial embed.
  useEffect(() => {
    if (!widgetId) return

    const observer = new ResizeObserver(() => reportSize(widgetId))
    observer.observe(document.body)

    return () => observer.disconnect()
  }, [widgetId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!widgetId) return

    setSubmitting(true)
    setSubmitError(null)

    const { error } = await supabase.from('leads').insert({
      widget_id: widgetId,
      name,
      contact,
      message,
    })

    setSubmitting(false)

    if (error) {
      setSubmitError('Gönderilemedi, lütfen tekrar deneyin.')
      return
    }

    setSubmitted(true)
  }

  if (loadError) {
    return <p className="widget-error">{loadError}</p>
  }

  if (submitted) {
    return <p className="widget-success">Teşekkürler, en kısa sürede size dönüş yapacağız.</p>
  }

  return (
    <form className="lead-form" onSubmit={handleSubmit}>
      <h2>{widget?.config?.title ?? 'Bize ulaşın'}</h2>

      <label>
        Ad Soyad
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>

      <label>
        E-posta / Telefon
        <input value={contact} onChange={(e) => setContact(e.target.value)} required />
      </label>

      <label>
        Mesaj
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} />
      </label>

      {submitError && <p className="widget-error">{submitError}</p>}

      <button type="submit" disabled={submitting || !widget}>
        {submitting ? 'Gönderiliyor…' : (widget?.config?.submitLabel ?? 'Gönder')}
      </button>
    </form>
  )
}

export default App
