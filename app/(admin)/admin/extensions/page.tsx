import { requireAdmin } from "@/features/auth/session"
import { getAllExtensionRequests } from "@/features/extensions/queries/extension.queries"
import { AdminExtensionsManager } from "@/features/extensions/components/admin-extensions-manager"

export default async function AdminExtensionsPage() {
  await requireAdmin()
  const requests = await getAllExtensionRequests()
  return <AdminExtensionsManager requests={requests} />
}
