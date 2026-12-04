import { requireUser } from "@/features/auth/session"
import {
  getCatalogBooks,
  getCategoriesWithCounts,
} from "@/features/catalog/queries/catalog.queries"
import { getMemberEligibility } from "@/features/borrowing/queries/borrowing.queries"
import { MemberCatalogBrowser } from "@/features/catalog/components/member-catalog-browser"

export default async function MemberCatalogPage() {
  const user = await requireUser()
  const [books, categories, eligibility] = await Promise.all([
    getCatalogBooks(),
    getCategoriesWithCounts(),
    getMemberEligibility(user.userId),
  ])

  return (
    <MemberCatalogBrowser
      books={books}
      categories={categories}
      eligibility={eligibility}
    />
  )
}
