import { Fragment, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { AVATAR_TINTS, initials } from '../lib/avatarTints'

type Appointment = {
  id: string
  slot_time: string
  status: string
  note: string | null
  created_at: string
}

type Lead = {
  id: string
  name: string | null
  contact: string | null
  message: string | null
  data: Record<string, string> | null
  contact_preference: string | null
  created_at: string
  score: number | null
  appointments: Appointment[] | null
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Bekliyor',
  confirmed: 'Onaylandı',
  cancelled: 'İptal edildi',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatExtra(data: Record<string, string> | null) {
  if (!data || Object.keys(data).length === 0) return '—'
  return Object.values(data).filter(Boolean).join(', ')
}

function scoreBadge(score: number | null) {
  if (score === null) return <span className="score-badge score-unscored">—</span>
  const band = score >= 70 ? 'score-high' : score >= 40 ? 'score-mid' : 'score-low'
  return <span className={`score-badge ${band}`}>{score}</span>
}

function appointmentBadge(lead: Lead) {
  const appointment = lead.appointments?.[0]
  if (appointment) {
    return `${formatDate(appointment.slot_time)} · ${STATUS_LABELS[appointment.status] ?? appointment.status}`
  }
  if (lead.contact_preference === 'direct_contact') {
    return 'İletişim istiyor'
  }
  return '—'
}

export function LeadsList() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null)

  useEffect(() => {
    // RLS scopes this to leads/appointments whose widget belongs to the
    // signed-in user's business — no manual business/widget filtering
    // needed. appointments is embedded via its lead_id FK.
    supabase
      .from('leads')
      .select('id, name, contact, message, data, contact_preference, created_at, score, appointments(id, slot_time, status, note, created_at)')
      .order('score', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          setError('Lead\'ler yüklenemedi.')
          return
        }
        setLeads(data as unknown as Lead[])
      })
  }, [])

  if (error) {
    return <p className="leads-error">{error}</p>
  }

  if (leads === null) {
    return <p>Yükleniyor…</p>
  }

  if (leads.length === 0) {
    return <p>Henüz lead yok.</p>
  }

  return (
    <div className="table-panel tint-coral">
    <table className="leads-table">
      <thead>
        <tr>
          <th>İsim</th>
          <th>İletişim</th>
          <th>Mesaj</th>
          <th>Puan</th>
          <th>Randevu</th>
          <th>Tarih</th>
        </tr>
      </thead>
      <tbody>
        {leads.map((lead, i) => {
          const expanded = expandedLeadId === lead.id
          return (
            <Fragment key={lead.id}>
              <tr
                className="lead-row"
                onClick={() => setExpandedLeadId(expanded ? null : lead.id)}
              >
                <td>
                  <div className="table-avatar">
                    <div className={`avatar-chip ${AVATAR_TINTS[i % AVATAR_TINTS.length]}`}>{initials(lead.name)}</div>
                    {lead.name ?? '—'}
                  </div>
                </td>
                <td>{lead.contact ?? '—'}</td>
                <td>{lead.message ?? '—'}</td>
                <td>{scoreBadge(lead.score)}</td>
                <td>{appointmentBadge(lead)}</td>
                <td>{formatDate(lead.created_at)}</td>
              </tr>
              {expanded && (
                <tr className="lead-detail-row">
                  <td colSpan={6}>
                    <div className="lead-detail-panel">
                      <section>
                        <h4>Talep</h4>
                        <p>
                          <strong>Mesaj:</strong> {lead.message ?? '—'}
                        </p>
                        <p>
                          <strong>Ek bilgi:</strong> {formatExtra(lead.data)}
                        </p>
                        <p>
                          <strong>Tercih:</strong>{' '}
                          {lead.contact_preference === 'direct_contact' ? 'Doğrudan iletişim istiyor' : '—'}
                        </p>
                      </section>

                      {lead.appointments && lead.appointments.length > 0 && (
                        <section>
                          <h4>Randevu</h4>
                          {lead.appointments.map((appointment) => (
                            <p key={appointment.id}>
                              <strong>{formatDate(appointment.slot_time)}</strong> ·{' '}
                              {STATUS_LABELS[appointment.status] ?? appointment.status}
                              {appointment.note && <> · Not: {appointment.note}</>}
                              <br />
                              <span className="lead-detail-meta">Alındı: {formatDate(appointment.created_at)}</span>
                            </p>
                          ))}
                        </section>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}
