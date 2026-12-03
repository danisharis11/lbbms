import { getAllExtensionRequests } from "@/features/extensions/dal/extension.queries"
import { AdminExtensionsManager } from "@/features/extensions/components/admin-extensions-manager"

export default async function AdminExtensionsPage() {
  const requests = await getAllExtensionRequests()
  return <AdminExtensionsManager requests={requests} />
}
