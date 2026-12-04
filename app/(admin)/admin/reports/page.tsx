import { requireAdmin } from "@/features/auth/session"
import { getAdminReportsData } from "@/features/reports/queries/reports.queries"
import { AdminReportsView } from "@/features/reports/components/admin-reports-view"

export default async function AdminReportsPage() {
  await requireAdmin()
  const data = await getAdminReportsData()
  return <AdminReportsView data={data} />
}
