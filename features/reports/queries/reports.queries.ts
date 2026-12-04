import "server-only"
import type { RowDataPacket } from "mysql2/promise"
import { db } from "@/db/db"
import { calculateOverdueDays } from "@/lib/format"
import {
  getActiveOverdueLoans,
  getAllFines,
} from "@/features/fines/queries/fines.queries"
import { getAllExtensionRequests } from "@/features/extensions/queries/extension.queries"
import type {
  ActiveBorrowedCopyReportItem,
  AdminDashboardOverviewData,
  AdminOverviewStats,
  AdminReportsData,
  CategoryInventoryReportItem,
  PendingBorrowingReportItem,
} from "@/features/reports/types"

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const [
    userCounts,
    bookCounts,
    copyCounts,
    borrowingCounts,
    extensionCounts,
    overdueCounts,
    fineCounts,
  ] = await Promise.all([
      db.execute<
        (RowDataPacket & { members: number; admins: number })[]
      >(
        `SELECT
           SUM(CASE WHEN User_Role = 'User' THEN 1 ELSE 0 END) AS members,
           SUM(CASE WHEN User_Role = 'Admin' THEN 1 ELSE 0 END) AS admins
         FROM USER`
      ),
      db.execute<(RowDataPacket & { totalTitles: number })[]>(
        `SELECT COUNT(*) AS totalTitles FROM BOOK`
      ),
      db.execute<
        (RowDataPacket & {
          totalCopies: number
          availableCopies: number
          borrowedCopies: number
        })[]
      >(
        `SELECT
           COUNT(*) AS totalCopies,
           SUM(CASE WHEN Availability_Status = 'Available' THEN 1 ELSE 0 END) AS availableCopies,
           SUM(CASE WHEN Availability_Status = 'Borrowed' THEN 1 ELSE 0 END) AS borrowedCopies
         FROM BOOK_COPY`
      ),
      db.execute<
        (RowDataPacket & { pendingCount: number; activeCount: number })[]
      >(
        `SELECT
           SUM(CASE WHEN Borrowing_Status = 'Pending' THEN 1 ELSE 0 END) AS pendingCount,
           SUM(CASE WHEN Borrowing_Status = 'Approved' THEN 1 ELSE 0 END) AS activeCount
         FROM BORROWING`
      ),
      db.execute<(RowDataPacket & { pendingExtensions: number })[]>(
        `SELECT COUNT(*) AS pendingExtensions
           FROM EXTENSION_REQUEST
          WHERE Approval_Status = 'Pending'`
      ),
      db.execute<(RowDataPacket & { overdueCount: number })[]>(
        `SELECT COUNT(*) AS overdueCount
           FROM BORROWING_DETAIL
           INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
          WHERE BORROWING.Borrowing_Status = 'Approved'
            AND BORROWING_DETAIL.Return_Date IS NULL
            AND BORROWING_DETAIL.Due_Date IS NOT NULL
            AND BORROWING_DETAIL.Due_Date < CURDATE()`
      ),
      db.execute<
        (RowDataPacket & {
          unpaidCount: number
          unpaidTotal: number
          paidTotal: number
        })[]
      >(
        `SELECT
           SUM(CASE WHEN Payment_Status = 'Unpaid' THEN 1 ELSE 0 END) AS unpaidCount,
           COALESCE(SUM(CASE WHEN Payment_Status = 'Unpaid' THEN Fine_Amount ELSE 0 END), 0) AS unpaidTotal,
           COALESCE(SUM(CASE WHEN Payment_Status = 'Paid' THEN Fine_Amount ELSE 0 END), 0) AS paidTotal
         FROM FINE`
      ),
    ])

  const userSummary = userCounts[0][0]
  const bookSummary = bookCounts[0][0]
  const copySummary = copyCounts[0][0]
  const borrowingSummary = borrowingCounts[0][0]
  const extensionSummary = extensionCounts[0][0]
  const overdueSummary = overdueCounts[0][0]
  const fineSummary = fineCounts[0][0]

  return {
    totalMembers: Number(userSummary?.members ?? 0),
    totalAdmins: Number(userSummary?.admins ?? 0),
    totalTitles: Number(bookSummary?.totalTitles ?? 0),
    totalCopies: Number(copySummary?.totalCopies ?? 0),
    availableCopies: Number(copySummary?.availableCopies ?? 0),
    borrowedCopies: Number(copySummary?.borrowedCopies ?? 0),
    pendingBorrowingsCount: Number(borrowingSummary?.pendingCount ?? 0),
    activeLoansCount: Number(borrowingSummary?.activeCount ?? 0),
    pendingExtensionsCount: Number(extensionSummary?.pendingExtensions ?? 0),
    overdueCopiesCount: Number(overdueSummary?.overdueCount ?? 0),
    unpaidFinesCount: Number(fineSummary?.unpaidCount ?? 0),
    unpaidFinesTotal: Number(fineSummary?.unpaidTotal ?? 0),
    paidFinesTotal: Number(fineSummary?.paidTotal ?? 0),
  }
}

export async function getActiveBorrowedCopiesReport(): Promise<ActiveBorrowedCopyReportItem[]> {
  const [rows] = await db.execute<
    (RowDataPacket & {
      Detail_ID: number
      Borrowing_ID: number
      Copy_ID: number
      Title: string
      Category_Name: string
      ISBN: string
      Full_Name: string
      Email: string
      Borrowing_Date: string | null
      Due_Date: string | null
    })[]
  >(
    `SELECT BORROWING_DETAIL.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            CATEGORY.Category_Name,
            BOOK.ISBN,
            USER.Full_Name,
            USER.Email,
            BORROWING.Borrowing_Date,
            BORROWING_DETAIL.Due_Date
       FROM BORROWING_DETAIL
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN CATEGORY ON BOOK.Category_ID = CATEGORY.Category_ID
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
      WHERE BORROWING.Borrowing_Status = 'Approved'
        AND BORROWING_DETAIL.Return_Date IS NULL
      ORDER BY BORROWING_DETAIL.Due_Date ASC, BORROWING_DETAIL.Detail_ID ASC`
  )

  return rows.map((row) => ({
    detailId: row.Detail_ID,
    borrowingId: row.Borrowing_ID,
    copyId: row.Copy_ID,
    bookTitle: row.Title,
    categoryName: row.Category_Name,
    isbn: row.ISBN,
    memberName: row.Full_Name,
    memberEmail: row.Email,
    borrowingDate: row.Borrowing_Date,
    dueDate: row.Due_Date,
    overdueDays: calculateOverdueDays(row.Due_Date),
  }))
}

export async function getPendingBorrowingsReport(): Promise<PendingBorrowingReportItem[]> {
  const [rows] = await db.execute<
    (RowDataPacket & {
      Borrowing_ID: number
      Full_Name: string
      Email: string
      Request_Date: string
      Copy_Count: number
      Book_Titles: string | null
    })[]
  >(
    `SELECT BORROWING.Borrowing_ID,
            USER.Full_Name,
            USER.Email,
            BORROWING.Request_Date,
            COUNT(BORROWING_DETAIL.Detail_ID) AS Copy_Count,
            GROUP_CONCAT(BOOK.Title ORDER BY BORROWING_DETAIL.Detail_ID SEPARATOR '; ') AS Book_Titles
       FROM BORROWING
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
       LEFT JOIN BORROWING_DETAIL ON BORROWING.Borrowing_ID = BORROWING_DETAIL.Borrowing_ID
       LEFT JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       LEFT JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
      WHERE BORROWING.Borrowing_Status = 'Pending'
      GROUP BY BORROWING.Borrowing_ID, USER.Full_Name, USER.Email, BORROWING.Request_Date
      ORDER BY BORROWING.Request_Date ASC, BORROWING.Borrowing_ID ASC`
  )

  return rows.map((row) => ({
    borrowingId: row.Borrowing_ID,
    memberName: row.Full_Name,
    memberEmail: row.Email,
    requestDate: row.Request_Date,
    copyCount: Number(row.Copy_Count ?? 0),
    bookTitles: row.Book_Titles ?? "—",
  }))
}

export async function getCategoryInventoryReport(): Promise<CategoryInventoryReportItem[]> {
  const [rows] = await db.execute<
    (RowDataPacket & {
      Category_ID: number
      Category_Name: string
      Title_Count: number
      Total_Copies: number
      Available_Copies: number
      Borrowed_Copies: number
    })[]
  >(
    `SELECT CATEGORY.Category_ID,
            CATEGORY.Category_Name,
            COUNT(DISTINCT BOOK.Book_ID) AS Title_Count,
            COUNT(BOOK_COPY.Copy_ID) AS Total_Copies,
            SUM(CASE WHEN BOOK_COPY.Availability_Status = 'Available' THEN 1 ELSE 0 END) AS Available_Copies,
            SUM(CASE WHEN BOOK_COPY.Availability_Status = 'Borrowed' THEN 1 ELSE 0 END) AS Borrowed_Copies
       FROM CATEGORY
       LEFT JOIN BOOK ON BOOK.Category_ID = CATEGORY.Category_ID
       LEFT JOIN BOOK_COPY ON BOOK_COPY.Book_ID = BOOK.Book_ID
      GROUP BY CATEGORY.Category_ID, CATEGORY.Category_Name
      ORDER BY CATEGORY.Category_Name ASC`
  )

  return rows.map((row) => ({
    categoryId: row.Category_ID,
    categoryName: row.Category_Name,
    titleCount: Number(row.Title_Count ?? 0),
    totalCopies: Number(row.Total_Copies ?? 0),
    availableCopies: Number(row.Available_Copies ?? 0),
    borrowedCopies: Number(row.Borrowed_Copies ?? 0),
  }))
}

export async function getAdminDashboardOverview(): Promise<AdminDashboardOverviewData> {
  const [stats, pendingBorrowings, overdueLoans, allExtensions, categorySummary] =
    await Promise.all([
      getAdminOverviewStats(),
      getPendingBorrowingsReport(),
      getActiveOverdueLoans(),
      getAllExtensionRequests(),
      getCategoryInventoryReport(),
    ])

  return {
    stats,
    recentPendingBorrowings: pendingBorrowings.slice(0, 6),
    urgentOverdueLoans: overdueLoans.slice(0, 6),
    pendingExtensions: allExtensions
      .filter((extension) => extension.approvalStatus === "Pending")
      .slice(0, 6),
    categorySummary,
  }
}

export async function getAdminReportsData(): Promise<AdminReportsData> {
  const [
    stats,
    activeBorrowedCopies,
    pendingBorrowings,
    allExtensions,
    overdueLoans,
    fines,
    categorySummary,
  ] = await Promise.all([
    getAdminOverviewStats(),
    getActiveBorrowedCopiesReport(),
    getPendingBorrowingsReport(),
    getAllExtensionRequests(),
    getActiveOverdueLoans(),
    getAllFines(),
    getCategoryInventoryReport(),
  ])

  return {
    generatedAt: new Date().toISOString(),
    stats,
    activeBorrowedCopies,
    pendingBorrowings,
    pendingExtensions: allExtensions.filter(
      (extension) => extension.approvalStatus === "Pending"
    ),
    overdueLoans,
    fines,
    categorySummary,
  }
}
