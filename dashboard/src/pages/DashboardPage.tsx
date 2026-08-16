import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { AVATAR_TINTS, initials } from '../lib/avatarTints'
import { useBusinessContext } from '../lib/BusinessContext'
import { sectorMotif } from '../lib/sectorMotifs'

type LeadWithAppt = {
  id: string
  name: string | null
  message: string | null
  score: number | null
  created_at: string
  appointments: { status: string }[] | null
}

type TopLead = {
  id: string
  name: string | null
  message: string | null
  score: number | null
}

type RecentLead = {
  id: string
  name: string | null
  message: string | null
  score: number | null
  created_at: string
  contact_preference: string | null
  appointments: { slot_time: string; status: string }[] | null
}

type Widget = {
  id: string
  config: { templateName?: string } | null
  businesses: { name: string }
}

// jsDay matches Date#getDay() (0=Pazar..6=Cumartesi), displayed Pzt-first.
const WEEKDAYS = [
  { jsDay: 1, label: 'Pzt', cls: 'c-mon' },
  { jsDay: 2, label: 'Sal', cls: 'c-tue' },
  { jsDay: 3, label: 'Çar', cls: 'c-wed' },
  { jsDay: 4, label: 'Per', cls: 'c-thu' },
  { jsDay: 5, label: 'Cum', cls: 'c-fri' },
  { jsDay: 6, label: 'Cmt', cls: 'c-sat' },
  { jsDay: 0, label: 'Paz', cls: 'c-sun' },
]

function startOfWeek(date: Date) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = (day === 0 ? -6 : 1) - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function scoreBadgeClass(score: number | null) {
  if (score === null) return 'score-unscored'
  if (score >= 70) return 'score-high'
  if (score >= 40) return 'score-mid'
  return 'score-low'
}

function formatShortDate(iso: string) {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

function appointmentChip(lead: RecentLead) {
  const confirmed = lead.appointments?.find((a) => a.status === 'confirmed')
  if (confirmed) {
    const when = new Date(confirmed.slot_time).toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
    return (
      <span className="appt-chip appt-confirmed">
        <span className="appt-dot" /> {when}
      </span>
    )
  }
  if (lead.contact_preference === 'direct_contact') {
    return (
      <span className="appt-chip appt-wants">
        <span className="appt-dot" /> İletişim istiyor
      </span>
    )
  }
  return (
    <span className="appt-chip appt-none">
      <span className="appt-dot" /> —
    </span>
  )
}

export function DashboardPage() {
  const [weekLeads, setWeekLeads] = useState<LeadWithAppt[] | null>(null)
  const [avgScore, setAvgScore] = useState<number | null>(null)
  const [weekAppointmentDays, setWeekAppointmentDays] = useState<number[] | null>(null)
  const [topLeads, setTopLeads] = useState<TopLead[] | null>(null)
  const [widgets, setWidgets] = useState<Widget[] | null>(null)
  const [recentLeads, setRecentLeads] = useState<RecentLead[] | null>(null)
  const navigate = useNavigate()
  const { selectedBusiness } = useBusinessContext()
  const widgetIds = selectedBusiness?.widgetIds ?? null

  useEffect(() => {
    const weekStart = startOfWeek(new Date())
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)

    let weekLeadsQuery = supabase
      .from('leads')
      .select('id, name, message, score, created_at, appointments(status)')
      .gte('created_at', weekStart.toISOString())
      .order('created_at', { ascending: false })
    if (widgetIds) weekLeadsQuery = weekLeadsQuery.in('widget_id', widgetIds)
    weekLeadsQuery.then(({ data, error }) => {
      if (error || !data) return
      setWeekLeads(data as unknown as LeadWithAppt[])
    })

    const scoreWindowStart = new Date()
    scoreWindowStart.setDate(scoreWindowStart.getDate() - 30)
    let avgScoreQuery = supabase
      .from('leads')
      .select('score')
      .not('score', 'is', null)
      .gte('created_at', scoreWindowStart.toISOString())
    if (widgetIds) avgScoreQuery = avgScoreQuery.in('widget_id', widgetIds)
    avgScoreQuery.then(({ data, error }) => {
      if (error || !data || data.length === 0) {
        setAvgScore(null)
        return
      }
      const avg = data.reduce((sum, row) => sum + (row.score ?? 0), 0) / data.length
      setAvgScore(Math.round(avg))
    })

    let weekApptsQuery = supabase
      .from('appointments')
      .select('slot_time')
      .eq('status', 'confirmed')
      .gte('slot_time', weekStart.toISOString())
      .lt('slot_time', weekEnd.toISOString())
    if (widgetIds) weekApptsQuery = weekApptsQuery.in('widget_id', widgetIds)
    weekApptsQuery.then(({ data, error }) => {
      if (error || !data) return
      setWeekAppointmentDays(data.map((row) => new Date(row.slot_time).getDay()))
    })

    let topLeadsQuery = supabase
      .from('leads')
      .select('id, name, message, score')
      .not('score', 'is', null)
      .order('score', { ascending: false })
      .limit(3)
    if (widgetIds) topLeadsQuery = topLeadsQuery.in('widget_id', widgetIds)
    topLeadsQuery.then(({ data, error }) => {
      if (error || !data) return
      setTopLeads(data)
    })

    let widgetsQuery = supabase.from('widgets').select('id, config, businesses!inner(name)')
    if (widgetIds) widgetsQuery = widgetsQuery.in('id', widgetIds)
    widgetsQuery.then(({ data }) => {
      setWidgets((data as unknown as Widget[] | null) ?? [])
    })

    let recentLeadsQuery = supabase
      .from('leads')
      .select('id, name, message, score, created_at, contact_preference, appointments(slot_time, status)')
      .order('created_at', { ascending: false })
      .limit(4)
    if (widgetIds) recentLeadsQuery = recentLeadsQuery.in('widget_id', widgetIds)
    recentLeadsQuery.then(({ data, error }) => {
      if (error || !data) return
      setRecentLeads(data as unknown as RecentLead[])
    })
  }, [widgetIds?.join(',')])

  const todayKey = new Date().toDateString()
  const todayCount = weekLeads?.filter((lead) => new Date(lead.created_at).toDateString() === todayKey).length ?? 0
  const convertedCount =
    weekLeads?.filter((lead) => (lead.appointments ?? []).some((a) => a.status === 'confirmed')).length ?? 0

  const dayCounts = WEEKDAYS.map((day) => ({
    ...day,
    count: weekAppointmentDays?.filter((d) => d === day.jsDay).length ?? 0,
  }))
  const maxCount = Math.max(1, ...dayCounts.map((d) => d.count))

  const gaugeRadius = 44
  const gaugeCircumference = 2 * Math.PI * gaugeRadius
  const gaugeOffset = gaugeCircumference * (1 - (avgScore ?? 0) / 100)

  return (
    <>
      <div className="page-head">
        <span className="eyebrow">Genel Bakış</span>
        <h1>Merhaba 👋</h1>
      </div>

      <div className="hero-row">
        <div className="card hero-card">
          {sectorMotif(selectedBusiness?.templateName) && (
            <div className="panel-motif hero-motif">{sectorMotif(selectedBusiness?.templateName)}</div>
          )}
          <div className="hero-top">
            <div>
              <div className="hero-label">Bu hafta gelen talepler</div>
              <div className="hero-number num">{weekLeads ? weekLeads.length : '—'}</div>
            </div>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">Bugün: {todayCount} yeni</div>
            <div className="hero-stat">Ortalama puan: {avgScore ?? '—'}</div>
            <div className="hero-stat">Randevuya dönüştü: {convertedCount}</div>
          </div>
          <Link className="hero-cta" to="/gorusme-talebi">
            Tüm talepleri gör
          </Link>
        </div>

        <div className="card gauge-card">
          <div className="hero-label">Ortalama lead puanı</div>
          <div className="gauge-row">
            <svg width="112" height="112" viewBox="0 0 112 112">
              <defs>
                <linearGradient id="gaugeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#4C8FA0" />
                  <stop offset="55%" stopColor="#8A5D40" />
                  <stop offset="100%" stopColor="#3B241A" />
                </linearGradient>
                <filter id="gaugeShadow" x="-40%" y="-40%" width="180%" height="180%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#3B241A" floodOpacity="0.35" />
                </filter>
              </defs>
              <circle cx="56" cy="56" r="32" fill="#FBEEE4" />
              <circle cx="56" cy="56" r={gaugeRadius} fill="none" stroke="rgba(75,46,34,0.12)" strokeWidth="11" />
              <circle
                cx="56"
                cy="56"
                r={gaugeRadius}
                fill="none"
                stroke="url(#gaugeGrad)"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                strokeDashoffset={gaugeOffset}
                transform="rotate(-90 56 56)"
                filter="url(#gaugeShadow)"
              />
              <text x="56" y="52" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="27" fill="#3B241A">
                {avgScore ?? '—'}
              </text>
              <text x="56" y="70" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="700" fontSize="10" fill="#3B241A" opacity="0.6">
                / 100
              </text>
            </svg>
            <div>
              <div className="gauge-number num">{avgScore !== null ? `%${avgScore}` : '—'}</div>
              <div className="gauge-sub">son 30 gün</div>
            </div>
          </div>
          <div className="gauge-note">
            Skorlama modeli her gün <b>03:00</b>'te otomatik çalışıyor.
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div className="panel tint-blue">
          <div className="panel-head">
            <h3>Bu Hafta Randevular</h3>
          </div>
          {weekAppointmentDays === null ? (
            <p>Yükleniyor…</p>
          ) : (
            <div className="bars">
              {dayCounts.map((day) => (
                <div className="bar-col" key={day.jsDay}>
                  <div className="bar-track">
                    <div className={`bar-fill ${day.cls}`} style={{ height: `${(day.count / maxCount) * 100}%` }} />
                  </div>
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel tint-mint">
          <div className="panel-head">
            <h3>Yüksek Puanlı Lead'ler</h3>
            <Link className="link" to="/gorusme-talebi">
              Hepsi
            </Link>
          </div>
          {topLeads === null ? (
            <p>Yükleniyor…</p>
          ) : topLeads.length === 0 ? (
            <p>Henüz skorlanmış lead yok.</p>
          ) : (
            topLeads.map((lead, i) => (
              <div className="lead-row-mini" key={lead.id}>
                <div className={`avatar-chip ${AVATAR_TINTS[i % AVATAR_TINTS.length]}`}>{initials(lead.name)}</div>
                <div className="lead-row-mini-info">
                  <strong>{lead.name ?? '—'}</strong>
                  <span>{lead.message ?? '—'}</span>
                </div>
                <div className={`score-badge ${scoreBadgeClass(lead.score)}`}>{lead.score}</div>
              </div>
            ))
          )}
        </div>

        <div className="panel tint-peach">
          <div className="panel-head">
            <h3>Widget'larım</h3>
            <Link className="link" to="/widget-ayarlari">
              Ayarlar
            </Link>
          </div>
          {widgets === null ? (
            <p>Yükleniyor…</p>
          ) : widgets.length === 0 ? (
            <p>Henüz widget yok.</p>
          ) : (
            widgets.map((widget) => (
              <div className="widget-row" key={widget.id}>
                <span className="widget-dot" />
                <div className="widget-row-info">
                  <strong>{widget.businesses.name}</strong>
                  <span>widget · {widget.id.slice(0, 8)}…</span>
                </div>
                <span className="template-tag">{widget.config?.templateName ?? 'Özel'}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="recent-table-panel">
        <div className="panel-head">
          <h3>Son Talepler</h3>
          <Link className="link" to="/gorusme-talebi">
            Görüşme Talebi'ne git
          </Link>
        </div>
        {recentLeads === null ? (
          <p>Yükleniyor…</p>
        ) : recentLeads.length === 0 ? (
          <p>Henüz talep yok.</p>
        ) : (
          <>
            <table className="recent-table">
              <thead>
                <tr>
                  <th>İsim</th>
                  <th>Mesaj</th>
                  <th>Puan</th>
                  <th>Randevu</th>
                  <th>Tarih</th>
                </tr>
              </thead>
              <tbody>
                {recentLeads.map((lead, i) => (
                  <tr
                    key={lead.id}
                    className="lead-row-clickable"
                    onClick={() => navigate('/gorusme-talebi')}
                  >
                    <td>
                      <div className="name-cell">
                        <div className={`avatar-chip ${AVATAR_TINTS[i % AVATAR_TINTS.length]}`}>{initials(lead.name)}</div>
                        {lead.name ?? '—'}
                      </div>
                    </td>
                    <td>{lead.message ?? '—'}</td>
                    <td>
                      <span className={`score-badge ${scoreBadgeClass(lead.score)}`}>{lead.score ?? '—'}</span>
                    </td>
                    <td>{appointmentChip(lead)}</td>
                    <td>{formatShortDate(lead.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="recent-table-foot">Satıra tıklayınca Görüşme Talebi sayfasına gider.</p>
          </>
        )}
      </div>
    </>
  )
}
