import { getAdminReportsData } from "@/features/reports/dal/reports.queries"
import { AdminReportsView } from "@/features/reports/components/admin-reports-view"

export default async function AdminReportsPage() {
  const data = await getAdminReportsData()
  return <AdminReportsView data={data} />
}
