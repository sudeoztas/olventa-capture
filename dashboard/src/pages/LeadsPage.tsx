import { LeadsList } from '../components/LeadsList'

export function LeadsPage() {
  return (
    <>
      <div className="page-head">
        <span className="eyebrow">Görüşme Talebi</span>
        <h1>Tüm Talepler</h1>
      </div>
      <LeadsList />
    </>
  )
}
