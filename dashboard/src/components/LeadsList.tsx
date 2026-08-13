import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Lead = {
  id: string
  name: string | null
  contact: string | null
  message: string | null
  data: Record<string, string> | null
  contact_preference: string | null
  created_at: string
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

export function LeadsList() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // RLS scopes this to leads whose widget belongs to the signed-in
    // user's business — no manual business/widget filtering needed.
    supabase
      .from('leads')
      .select('id, name, contact, message, data, contact_preference, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          setError('Lead\'ler yüklenemedi.')
          return
        }
        setLeads(data)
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
    <table className="leads-table">
      <thead>
        <tr>
          <th>İsim</th>
          <th>İletişim</th>
          <th>Mesaj</th>
          <th>Ek bilgi</th>
          <th>Tercih</th>
          <th>Tarih</th>
        </tr>
      </thead>
      <tbody>
        {leads.map((lead) => (
          <tr key={lead.id}>
            <td>{lead.name ?? '—'}</td>
            <td>{lead.contact ?? '—'}</td>
            <td>{lead.message ?? '—'}</td>
            <td>{formatExtra(lead.data)}</td>
            <td>{lead.contact_preference === 'direct_contact' ? 'Doğrudan iletişim istiyor' : '—'}</td>
            <td>{formatDate(lead.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
