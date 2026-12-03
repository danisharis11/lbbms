import {
  getCatalogBooks,
  getCategoriesWithCounts,
} from "@/features/catalog/dal/catalog.queries"
import { AdminCatalogManager } from "@/features/catalog/components/admin-catalog-manager"

export default async function AdminBooksPage() {
  const [books, categories] = await Promise.all([
    getCatalogBooks(),
    getCategoriesWithCounts(),
  ])

  return <AdminCatalogManager books={books} categories={categories} />
}
