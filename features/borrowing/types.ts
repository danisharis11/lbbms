export type BorrowingStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Cancelled"
  | "Returned"

export interface BorrowingDetailItem {
  detailId: number
  borrowingId: number
  copyId: number
  bookId: number
  bookTitle: string
  bookAuthor: string
  categoryName: string
  isbn: string
  copyStatus: "Available" | "Borrowed"
  dueDate: string | null
  returnDate: string | null
  overdueDays: number
  isOverdue: boolean
  pendingExtensionId: number | null
  fineId: number | null
  fineAmount: number | null
  finePaymentStatus: "Unpaid" | "Paid" | null
}

export interface BorrowingRecord {
  borrowingId: number
  userId: number
  memberName: string
  memberEmail: string
  memberContact: string
  adminId: number | null
  adminName: string | null
  requestDate: string
  approvalDate: string | null
  borrowingDate: string | null
  borrowingStatus: BorrowingStatus
  items: BorrowingDetailItem[]
}
