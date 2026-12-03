import type { ActiveOverdueLoanItem, FineRecord } from "@/features/fines/types"
import type { ExtensionRequestRecord } from "@/features/extensions/types"

export interface ActiveBorrowedCopyReportItem {
  detailId: number
  borrowingId: number
  copyId: number
  bookTitle: string
  categoryName: string
  isbn: string
  memberName: string
  memberEmail: string
  borrowingDate: string | null
  dueDate: string | null
  overdueDays: number
}

export interface PendingBorrowingReportItem {
  borrowingId: number
  memberName: string
  memberEmail: string
  requestDate: string
  copyCount: number
  bookTitles: string
}

export interface CategoryInventoryReportItem {
  categoryId: number
  categoryName: string
  titleCount: number
  totalCopies: number
  availableCopies: number
  borrowedCopies: number
}

export interface AdminOverviewStats {
  totalMembers: number
  totalAdmins: number
  totalTitles: number
  totalCopies: number
  availableCopies: number
  borrowedCopies: number
  pendingBorrowingsCount: number
  activeLoansCount: number
  pendingExtensionsCount: number
  overdueCopiesCount: number
  unpaidFinesCount: number
  unpaidFinesTotal: number
  paidFinesTotal: number
}

export interface AdminDashboardOverviewData {
  stats: AdminOverviewStats
  recentPendingBorrowings: PendingBorrowingReportItem[]
  urgentOverdueLoans: ActiveOverdueLoanItem[]
  pendingExtensions: ExtensionRequestRecord[]
  categorySummary: CategoryInventoryReportItem[]
}

export interface AdminReportsData {
  generatedAt: string
  stats: AdminOverviewStats
  activeBorrowedCopies: ActiveBorrowedCopyReportItem[]
  pendingBorrowings: PendingBorrowingReportItem[]
  pendingExtensions: ExtensionRequestRecord[]
  overdueLoans: ActiveOverdueLoanItem[]
  fines: FineRecord[]
  categorySummary: CategoryInventoryReportItem[]
}
