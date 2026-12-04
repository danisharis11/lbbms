import { requireAdmin } from "@/features/auth/session"
import {
  getCatalogBooks,
  getCategoriesWithCounts,
} from "@/features/catalog/queries/catalog.queries"
import { AdminCatalogManager } from "@/features/catalog/components/admin-catalog-manager"

export default async function AdminBooksPage() {
  await requireAdmin()
  const [books, categories] = await Promise.all([
    getCatalogBooks(),
    getCategoriesWithCounts(),
  ])

  return <AdminCatalogManager books={books} categories={categories} />
}
