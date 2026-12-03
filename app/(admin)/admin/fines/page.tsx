import {
  getActiveOverdueLoans,
  getAllFines,
} from "@/features/fines/dal/fines.queries"
import { AdminFinesManager } from "@/features/fines/components/admin-fines-manager"

export default async function AdminFinesPage() {
  const [fines, overdueLoans] = await Promise.all([
    getAllFines(),
    getActiveOverdueLoans(),
  ])
  return <AdminFinesManager fines={fines} overdueLoans={overdueLoans} />
}
