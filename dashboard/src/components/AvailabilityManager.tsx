import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Widget = {
  id: string
  businesses: { name: string }
}

type Slot = {
  id: string
  start_time: string
  is_booked: boolean
}

function formatSlot(iso: string) {
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
}

function WidgetAvailability({ widget }: { widget: Widget }) {
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [newTime, setNewTime] = useState('')
  const [error, setError] = useState<string | null>(null)

  function loadSlots() {
    supabase
      .from('availability_slots')
      .select('id, start_time, is_booked')
      .eq('widget_id', widget.id)
      .gte('start_time', new Date().toISOString())
      .order('start_time', { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          setError('Uygunluk saatleri yüklenemedi.')
          return
        }
        setSlots(data)
      })
  }

  useEffect(loadSlots, [widget.id])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!newTime) return

    const { error } = await supabase
      .from('availability_slots')
      .insert({ widget_id: widget.id, start_time: new Date(newTime).toISOString() })

    if (error) {
      setError('Eklenemedi, lütfen tekrar deneyin.')
      return
    }

    setNewTime('')
    setError(null)
    loadSlots()
  }

  async function handleDelete(slotId: string) {
    const { error } = await supabase.from('availability_slots').delete().eq('id', slotId)
    if (error) {
      setError('Silinemedi, lütfen tekrar deneyin.')
      return
    }
    loadSlots()
  }

  return (
    <div className="availability-widget">
      <h3>{widget.businesses.name}</h3>

      <form className="availability-add-form" onSubmit={handleAdd}>
        <input
          type="datetime-local"
          value={newTime}
          onChange={(e) => setNewTime(e.target.value)}
          required
        />
        <button type="submit">Uygunluk ekle</button>
      </form>

      {error && <p className="leads-error">{error}</p>}

      {slots === null ? (
        <p>Yükleniyor…</p>
      ) : slots.length === 0 ? (
        <p>Henüz uygunluk eklenmedi.</p>
      ) : (
        <ul className="availability-slot-list">
          {slots.map((slot) => (
            <li key={slot.id}>
              <span>{formatSlot(slot.start_time)}</span>
              {slot.is_booked ? (
                <span className="slot-booked">dolu</span>
              ) : (
                <button type="button" onClick={() => handleDelete(slot.id)}>
                  Sil
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AvailabilityManager() {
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

  if (widgets === null || widgets.length === 0) {
    return null
  }

  return (
    <section className="availability-manager">
      <h2>Randevu Uygunluğu</h2>
      {widgets.map((widget) => (
        <WidgetAvailability key={widget.id} widget={widget} />
      ))}
    </section>
  )
}
