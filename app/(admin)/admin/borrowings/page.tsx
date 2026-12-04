import { requireAdmin } from "@/features/auth/session"
import { getAllBorrowings } from "@/features/borrowing/queries/borrowing.queries"
import { AdminBorrowingsManager } from "@/features/borrowing/components/admin-borrowings-manager"

export default async function AdminBorrowingsPage() {
  await requireAdmin()
  const borrowings = await getAllBorrowings()
  return <AdminBorrowingsManager borrowings={borrowings} />
}
