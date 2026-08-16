import { AvailabilityManager } from '../components/AvailabilityManager'

export function AppointmentsPage() {
  return (
    <>
      <div className="page-head">
        <span className="eyebrow">Randevu</span>
        <h1>Randevu Uygunluğu</h1>
      </div>
      <AvailabilityManager />
    </>
  )
}
