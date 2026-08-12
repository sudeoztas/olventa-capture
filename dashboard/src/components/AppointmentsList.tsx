import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Appointment = {
  id: string
  slot_time: string
  status: string
  created_at: string
  leads: { name: string | null; contact: string | null } | null
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Bekliyor',
  confirmed: 'Onaylandı',
  cancelled: 'İptal edildi',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
}

export function AppointmentsList() {
  const [appointments, setAppointments] = useState<Appointment[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // RLS scopes this to appointments whose widget belongs to the
    // signed-in user's business — no manual business/widget filtering.
    supabase
      .from('appointments')
      .select('id, slot_time, status, created_at, leads(name, contact)')
      .order('slot_time', { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          setError('Randevular yüklenemedi.')
          return
        }
        setAppointments(data as unknown as Appointment[])
      })
  }, [])

  if (error) {
    return <p className="leads-error">{error}</p>
  }

  if (appointments === null) {
    return <p>Yükleniyor…</p>
  }

  if (appointments.length === 0) {
    return <p>Henüz randevu yok.</p>
  }

  return (
    <table className="leads-table">
      <thead>
        <tr>
          <th>Randevu saati</th>
          <th>İsim</th>
          <th>İletişim</th>
          <th>Durum</th>
        </tr>
      </thead>
      <tbody>
        {appointments.map((appointment) => (
          <tr key={appointment.id}>
            <td>{formatDate(appointment.slot_time)}</td>
            <td>{appointment.leads?.name ?? '—'}</td>
            <td>{appointment.leads?.contact ?? '—'}</td>
            <td>{STATUS_LABELS[appointment.status] ?? appointment.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
