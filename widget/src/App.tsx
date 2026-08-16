import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'
import { reportSize } from './lib/embedResize'
import './App.css'

type TemplateField = {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select'
  required?: boolean
  options?: string[]
}

type WidgetConfig = {
  title?: string
  submitLabel?: string
  fields?: TemplateField[]
}

type Widget = {
  id: string
  config: WidgetConfig
}

type Slot = {
  slot_time: string
}

type BookSlotResult = {
  slot_time: string
}

// Fallback for widgets with no template applied yet (config.fields empty).
const DEFAULT_FIELDS: TemplateField[] = [
  { key: 'name', label: 'Ad Soyad', type: 'text', required: true },
  { key: 'contact', label: 'E-posta / Telefon', type: 'text', required: true },
  { key: 'message', label: 'Mesaj', type: 'textarea', required: false },
]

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

const PLACEHOLDER_BY_KEY: Record<string, string> = {
  name: 'Adınız Soyadınız',
  contact: 'E-posta veya telefon numaranız',
  message: 'Mesajınızı buraya yazın',
}

function placeholderFor(field: TemplateField) {
  if (PLACEHOLDER_BY_KEY[field.key]) return PLACEHOLDER_BY_KEY[field.key]
  return field.type === 'textarea' ? 'Detayları buraya yazabilirsiniz' : `${field.label} yazın`
}

function App() {
  const widgetId = getWidgetId()
  const [widget, setWidget] = useState<Widget | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [slots, setSlots] = useState<Slot[] | null>(null)

  // Dynamic message-form field values, keyed by field.key (sector
  // template driven — see widgets.config.fields).
  const [values, setValues] = useState<Record<string, string>>({})

  // The appointment step's own fields — prefilled from the message
  // form's name/contact once step 1 is submitted, but stay editable in
  // case the visitor wants a different contact method for the booking.
  const [apptName, setApptName] = useState('')
  const [apptContact, setApptContact] = useState('')
  const [apptNote, setApptNote] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Step 1's own lead id, so step 2's "contact me instead" option can
  // flag that specific lead without booking a slot.
  const [leadId, setLeadId] = useState<string | null>(null)

  // Sequential flow state: step 1 (the form) is done once formSubmitted
  // is true. If the widget has open slots, showAppointmentStep switches
  // to step 2 right after; "İptal et" backs out of it (to the plain
  // step-1 thank-you) without touching formSubmitted.
  const [formSubmitted, setFormSubmitted] = useState(false)
  const [showAppointmentStep, setShowAppointmentStep] = useState(false)
  const [selectedSlotTime, setSelectedSlotTime] = useState('')
  const [contactPreferred, setContactPreferred] = useState(false)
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
      .rpc('get_available_slots', { p_widget_id: widgetId })
      .then(({ data, error }) => {
        if (error || !data) return
        setSlots(data)
        setSelectedSlotTime((current) => current || data[0]?.slot_time || '')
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

  const fields = widget?.config?.fields?.length ? widget.config.fields : DEFAULT_FIELDS
  const hasSlots = (slots?.length ?? 0) > 0

  function setFieldValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleMessageSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!widgetId) return

    setSubmitting(true)
    setSubmitError(null)

    // name/contact/message map to their dedicated columns when a field
    // with that key exists; anything else (case_type, service, ...) is
    // sector-template-specific and goes into the free-form data column.
    const { name, contact, message, ...extra } = values

    const { data, error } = await supabase.rpc('submit_lead', {
      p_widget_id: widgetId,
      p_name: name ?? '',
      p_contact: contact ?? '',
      p_message: message || null,
      p_data: extra,
    })

    setSubmitting(false)

    if (error || !data) {
      setSubmitError('Gönderilemedi, lütfen tekrar deneyin.')
      return
    }

    setLeadId(data as string)
    setApptName(name ?? '')
    setApptContact(contact ?? '')
    setFormSubmitted(true)
    if (hasSlots) {
      setShowAppointmentStep(true)
    }
  }

  async function handleAppointmentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedSlotTime || !widgetId) return

    setSubmitting(true)
    setSubmitError(null)

    const { data, error } = await supabase.rpc('book_slot', {
      p_widget_id: widgetId,
      p_slot_time: selectedSlotTime,
      p_name: apptName,
      p_contact: apptContact,
      p_message: apptNote || null,
      p_lead_id: leadId,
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
      setSlots((current) => current?.filter((slot) => slot.slot_time !== selectedSlotTime) ?? current)
      setSelectedSlotTime((current) => (current === selectedSlotTime ? '' : current))
      return
    }

    setConfirmedSlotTime((data as BookSlotResult).slot_time)
  }

  async function handleContactPreference() {
    if (!leadId) return

    setSubmitting(true)
    setSubmitError(null)

    const { error } = await supabase.rpc('mark_lead_contact_preference', { p_lead_id: leadId })

    setSubmitting(false)

    if (error) {
      setSubmitError('Bir şeyler ters gitti, lütfen tekrar deneyin.')
      return
    }

    setContactPreferred(true)
  }

  function handleCancelAppointment() {
    setSubmitError(null)
    setShowAppointmentStep(false)
  }

  if (loadError) {
    return (
      <div className="lead-form-wrapper">
        <p className="widget-error">{loadError}</p>
      </div>
    )
  }

  if (confirmedSlotTime) {
    return (
      <div className="lead-form-wrapper">
        <p className="widget-success">Randevunuz alındı: {formatSlot(confirmedSlotTime)}. Sizi bekliyoruz.</p>
      </div>
    )
  }

  if (contactPreferred) {
    return (
      <div className="lead-form-wrapper">
        <p className="widget-success">Teşekkürler, size en kısa sürede e-posta ile ulaşacağız.</p>
      </div>
    )
  }

  if (formSubmitted && showAppointmentStep && hasSlots) {
    return (
      <div className="lead-form-wrapper">
        <h2>Randevu alın</h2>
        <form className="lead-form" onSubmit={handleAppointmentSubmit}>
          <label>
            Uygun saat
            <select value={selectedSlotTime} onChange={(e) => setSelectedSlotTime(e.target.value)} required>
              {slots!.map((slot) => (
                <option key={slot.slot_time} value={slot.slot_time}>
                  {formatSlot(slot.slot_time)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Ad Soyad
            <input
              value={apptName}
              onChange={(e) => setApptName(e.target.value)}
              placeholder="Adınız Soyadınız"
              required
            />
          </label>

          <label>
            E-posta / Telefon
            <input
              value={apptContact}
              onChange={(e) => setApptContact(e.target.value)}
              placeholder="E-posta veya telefon numaranız"
              required
            />
          </label>

          <label>
            Not (opsiyonel)
            <textarea
              value={apptNote}
              onChange={(e) => setApptNote(e.target.value)}
              placeholder="Eklemek istediğiniz bir not var mı?"
              rows={3}
            />
          </label>

          {submitError && <p className="widget-error">{submitError}</p>}

          <button type="submit" disabled={submitting || !selectedSlotTime}>
            {submitting ? 'Gönderiliyor…' : 'Randevu al'}
          </button>
          <button type="button" onClick={handleContactPreference} disabled={submitting}>
            Firma benimle iletişime geçsin
          </button>
          <button type="button" className="appointment-cancel" onClick={handleCancelAppointment} disabled={submitting}>
            İptal et
          </button>
        </form>
      </div>
    )
  }

  if (formSubmitted) {
    return (
      <div className="lead-form-wrapper">
        <p className="widget-success">Teşekkürler, en kısa sürede size dönüş yapacağız.</p>
      </div>
    )
  }

  return (
    <div className="lead-form-wrapper">
      <h2>{widget?.config?.title ?? 'Bize ulaşın'}</h2>

      <form className="lead-form" onSubmit={handleMessageSubmit}>
        {fields.map((field) => (
          <label key={field.key}>
            {field.label}
            {field.type === 'textarea' ? (
              <textarea
                value={values[field.key] ?? ''}
                onChange={(e) => setFieldValue(field.key, e.target.value)}
                placeholder={placeholderFor(field)}
                rows={4}
                required={field.required}
              />
            ) : field.type === 'select' ? (
              <select
                value={values[field.key] ?? ''}
                onChange={(e) => setFieldValue(field.key, e.target.value)}
                required={field.required}
              >
                <option value="" disabled>
                  Seçiniz
                </option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={values[field.key] ?? ''}
                onChange={(e) => setFieldValue(field.key, e.target.value)}
                placeholder={placeholderFor(field)}
                required={field.required}
              />
            )}
          </label>
        ))}

        {submitError && <p className="widget-error">{submitError}</p>}

        <button type="submit" disabled={submitting || !widget}>
          {submitting ? 'Gönderiliyor…' : (widget?.config?.submitLabel ?? 'Gönder')}
        </button>
      </form>
    </div>
  )
}

export default App
