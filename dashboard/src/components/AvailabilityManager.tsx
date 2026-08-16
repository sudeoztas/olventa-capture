import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { sectorMotif } from '../lib/sectorMotifs'

type Widget = {
  id: string
  slot_duration_minutes: number
  config: { templateName?: string } | null
  businesses: { name: string }
}

type DayHours = {
  day_of_week: number
  is_open: boolean
  start_time: string
  end_time: string
}

const DAYS: { value: number; label: string; tint: string }[] = [
  { value: 1, label: 'Pazartesi', tint: 'tint-mint' },
  { value: 2, label: 'Salı', tint: 'tint-blue' },
  { value: 3, label: 'Çarşamba', tint: 'tint-peach' },
  { value: 4, label: 'Perşembe', tint: 'tint-sage' },
  { value: 5, label: 'Cuma', tint: 'tint-coral' },
  { value: 6, label: 'Cumartesi', tint: 'tint-mint' },
  { value: 0, label: 'Pazar', tint: 'tint-blue' },
]

const PANEL_TINTS = ['tint-mint', 'tint-blue', 'tint-peach', 'tint-sage', 'tint-coral']

const SLOT_DURATIONS = [30, 45, 60, 90]

function defaultHours(): Record<number, DayHours> {
  const hours: Record<number, DayHours> = {}
  for (const day of DAYS) {
    hours[day.value] = { day_of_week: day.value, is_open: false, start_time: '09:00', end_time: '18:00' }
  }
  return hours
}

// "09:00:00" (Postgres time) -> "09:00" (<input type="time"> expects this).
function toInputTime(value: string) {
  return value.slice(0, 5)
}

function WidgetBusinessHours({ widget, panelTint }: { widget: Widget; panelTint: string }) {
  const [hours, setHours] = useState<Record<number, DayHours>>(defaultHours())
  const [slotDuration, setSlotDuration] = useState(widget.slot_duration_minutes)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('business_hours')
      .select('day_of_week, is_open, start_time, end_time')
      .eq('widget_id', widget.id)
      .then(({ data, error }) => {
        if (error || !data) return
        setHours((current) => {
          const next = { ...current }
          for (const row of data as DayHours[]) {
            next[row.day_of_week] = {
              day_of_week: row.day_of_week,
              is_open: row.is_open,
              start_time: toInputTime(row.start_time),
              end_time: toInputTime(row.end_time),
            }
          }
          return next
        })
      })
  }, [widget.id])

  function updateDay(day: number, patch: Partial<DayHours>) {
    setHours((current) => ({ ...current, [day]: { ...current[day], ...patch } }))
  }

  async function handleSave() {
    setStatus(null)

    const rows = DAYS.map((day) => ({ widget_id: widget.id, ...hours[day.value] }))

    const { error: hoursError } = await supabase
      .from('business_hours')
      .upsert(rows, { onConflict: 'widget_id,day_of_week' })

    const { error: widgetError } = await supabase
      .from('widgets')
      .update({ slot_duration_minutes: slotDuration })
      .eq('id', widget.id)

    setStatus(hoursError || widgetError ? 'Kaydedilemedi, tekrar dene.' : 'Kaydedildi.')
  }

  const motif = sectorMotif(widget.config?.templateName)

  return (
    <div className={`panel availability-widget ${panelTint}`}>
      {motif && <div className="panel-motif">{motif}</div>}
      <h3>{widget.businesses.name}</h3>

      <label className="slot-duration-field">
        Randevu süresi
        <select value={slotDuration} onChange={(e) => setSlotDuration(Number(e.target.value))}>
          {SLOT_DURATIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} dk
            </option>
          ))}
        </select>
      </label>

      <ul className="business-hours-list">
        {DAYS.map((day) => {
          const dayHours = hours[day.value]
          return (
            <li key={day.value} className={day.tint}>
              <label className="day-toggle">
                <input
                  type="checkbox"
                  checked={dayHours.is_open}
                  onChange={(e) => updateDay(day.value, { is_open: e.target.checked })}
                />
                {day.label}
              </label>
              {' '}
              <input
                type="time"
                value={dayHours.start_time}
                onChange={(e) => updateDay(day.value, { start_time: e.target.value })}
                disabled={!dayHours.is_open}
              />
              <span className="time-sep">–</span>
              <input
                type="time"
                value={dayHours.end_time}
                onChange={(e) => updateDay(day.value, { end_time: e.target.value })}
                disabled={!dayHours.is_open}
              />
            </li>
          )
        })}
      </ul>

      <button type="button" className="save-fields-button" onClick={handleSave}>
        Mesai saatlerini kaydet
      </button>

      {status && <p className="template-status">{status}</p>}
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
      .select('id, slot_duration_minutes, config, businesses!inner(name)')
      .then(({ data }) => {
        setWidgets((data as unknown as Widget[] | null) ?? [])
      })
  }, [])

  if (widgets === null || widgets.length === 0) {
    return null
  }

  return (
    <section className="availability-manager">
      {widgets.map((widget, i) => (
        <WidgetBusinessHours key={widget.id} widget={widget} panelTint={PANEL_TINTS[i % PANEL_TINTS.length]} />
      ))}
    </section>
  )
}
