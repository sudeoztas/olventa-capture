import { AvailabilityManager } from '../components/AvailabilityManager'
import { AppointmentsList } from '../components/AppointmentsList'

export function AppointmentsPage() {
  return (
    <>
      <AvailabilityManager />
      <h1>Randevular</h1>
      <AppointmentsList />
    </>
  )
}
