export type FinePaymentStatus = "Unpaid" | "Paid"

export interface FineRecord {
  fineId: number
  detailId: number
  borrowingId: number
  copyId: number
  bookTitle: string
  isbn: string
  userId: number
  memberName: string
  memberEmail: string
  memberContact: string
  dueDate: string | null
  returnDate: string | null
  overdueDays: number
  fineAmount: number
  fineDate: string
  paymentStatus: FinePaymentStatus
}

export interface ActiveOverdueLoanItem {
  detailId: number
  borrowingId: number
  copyId: number
  bookTitle: string
  isbn: string
  userId: number
  memberName: string
  memberEmail: string
  memberContact: string
  borrowingDate: string | null
  dueDate: string
  overdueDays: number
  estimatedFine: number
}
