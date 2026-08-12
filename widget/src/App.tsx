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

type Slot = {
  id: string
  start_time: string
}

type BookSlotResult = {
  slot_time: string
}

// Falls back to the M1 seed widget (supabase/seed.sql) so the page works
// standalone without ?widgetId= until M2 adds the real embed flow.
const DEFAULT_WIDGET_ID = import.meta.env.VITE_DEFAULT_WIDGET_ID as string | undefined

function getWidgetId(): string | undefined {
  const params = new URLSearchParams(window.location.search)
  return params.get('widgetId') ?? DEFAULT_WIDGET_ID
}

function formatSlot(iso: string) {
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
}

function App() {
  const widgetId = getWidgetId()
  const [widget, setWidget] = useState<Widget | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [mode, setMode] = useState<'message' | 'appointment'>('message')
  const [selectedSlotId, setSelectedSlotId] = useState('')

  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [message, setMessage] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmedSlotTime, setConfirmedSlotTime] = useState<string | null>(null)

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

  useEffect(() => {
    if (!widgetId) return

    supabase
      .from('availability_slots')
      .select('id, start_time')
      .eq('widget_id', widgetId)
      .eq('is_booked', false)
      .gt('start_time', new Date().toISOString())
      .order('start_time', { ascending: true })
      .then(({ data, error }) => {
        if (error || !data) return
        setSlots(data)
        setSelectedSlotId((current) => current || data[0]?.id || '')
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

  async function handleMessageSubmit(e: React.FormEvent) {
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

  async function handleAppointmentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedSlotId) return

    setSubmitting(true)
    setSubmitError(null)

    const { data, error } = await supabase.rpc('book_slot', {
      p_slot_id: selectedSlotId,
      p_name: name,
      p_contact: contact,
      p_message: message || null,
    })

    setSubmitting(false)

    if (error) {
      const takenByOther = error.message.includes('az önce başkası')
      setSubmitError(
        takenByOther
          ? 'Bu saat az önce başkası tarafından alındı. Lütfen başka bir saat seçin.'
          : 'Randevu alınamadı, lütfen tekrar deneyin.',
      )
      // the slot is stale either way (taken, or gone) — drop it so the
      // visitor can't resubmit the same one.
      setSlots((current) => current?.filter((slot) => slot.id !== selectedSlotId) ?? current)
      setSelectedSlotId((current) => (current === selectedSlotId ? '' : current))
      return
    }

    setConfirmedSlotTime((data as BookSlotResult).slot_time)
  }

  if (loadError) {
    return <p className="widget-error">{loadError}</p>
  }

  if (confirmedSlotTime) {
    return (
      <p className="widget-success">Randevunuz alındı: {formatSlot(confirmedSlotTime)}. Sizi bekliyoruz.</p>
    )
  }

  if (submitted) {
    return <p className="widget-success">Teşekkürler, en kısa sürede size dönüş yapacağız.</p>
  }

  const hasSlots = (slots?.length ?? 0) > 0

  return (
    <div className="lead-form-wrapper">
      <h2>{widget?.config?.title ?? 'Bize ulaşın'}</h2>

      {hasSlots && (
        <div className="mode-switch">
          <button type="button" className={mode === 'message' ? 'active' : ''} onClick={() => setMode('message')}>
            Mesaj gönder
          </button>
          <button
            type="button"
            className={mode === 'appointment' ? 'active' : ''}
            onClick={() => setMode('appointment')}
          >
            Randevu al
          </button>
        </div>
      )}

      {mode === 'appointment' && hasSlots ? (
        <form className="lead-form" onSubmit={handleAppointmentSubmit}>
          <label>
            Uygun saat
            <select value={selectedSlotId} onChange={(e) => setSelectedSlotId(e.target.value)} required>
              {slots!.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {formatSlot(slot.start_time)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Ad Soyad
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>

          <label>
            E-posta / Telefon
            <input value={contact} onChange={(e) => setContact(e.target.value)} required />
          </label>

          <label>
            Not (opsiyonel)
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
          </label>

          {submitError && <p className="widget-error">{submitError}</p>}

          <button type="submit" disabled={submitting || !selectedSlotId}>
            {submitting ? 'Gönderiliyor…' : 'Randevu al'}
          </button>
        </form>
      ) : (
        <form className="lead-form" onSubmit={handleMessageSubmit}>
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
      )}
    </div>
  )
}

export default App
