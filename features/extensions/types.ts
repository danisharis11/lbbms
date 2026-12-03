export type ExtensionApprovalStatus = "Pending" | "Approved" | "Rejected"

export interface ExtensionRequestRecord {
  extensionId: number
  detailId: number
  borrowingId: number
  copyId: number
  bookTitle: string
  isbn: string
  userId: number
  memberName: string
  memberEmail: string
  currentDueDate: string | null
  requestDate: string
  requestedDueDate: string
  approvalStatus: ExtensionApprovalStatus
  adminId: number | null
  adminName: string | null
  returnDate: string | null
}
