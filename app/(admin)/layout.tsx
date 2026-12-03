import { requireAdmin } from "@/features/auth/dal/session"
import { AdminShell } from "@/components/layout/admin-sidebar"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const admin = await requireAdmin()

  return <AdminShell user={admin}>{children}</AdminShell>
}
