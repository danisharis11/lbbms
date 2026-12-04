import { requireAdmin } from "@/features/auth/session"
import {
  getActiveOverdueLoans,
  getAllFines,
} from "@/features/fines/queries/fines.queries"
import { AdminFinesManager } from "@/features/fines/components/admin-fines-manager"

export default async function AdminFinesPage() {
  await requireAdmin()
  const [fines, overdueLoans] = await Promise.all([
    getAllFines(),
    getActiveOverdueLoans(),
  ])
  return <AdminFinesManager fines={fines} overdueLoans={overdueLoans} />
}
