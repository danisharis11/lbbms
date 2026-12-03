import { getAllBorrowings } from "@/features/borrowing/dal/borrowing.queries"
import { AdminBorrowingsManager } from "@/features/borrowing/components/admin-borrowings-manager"

export default async function AdminBorrowingsPage() {
  const borrowings = await getAllBorrowings()
  return <AdminBorrowingsManager borrowings={borrowings} />
}
