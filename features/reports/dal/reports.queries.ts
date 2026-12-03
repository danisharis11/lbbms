import "server-only"
import type { RowDataPacket } from "mysql2"
import { db } from "@/dal/db"
import { calculateOverdueDays } from "@/lib/format"
import {
  getActiveOverdueLoans,
  getAllFines,
} from "@/features/fines/dal/fines.queries"
import { getAllExtensionRequests } from "@/features/extensions/dal/extension.queries"
import type {
  ActiveBorrowedCopyReportItem,
  AdminDashboardOverviewData,
  AdminOverviewStats,
  AdminReportsData,
  CategoryInventoryReportItem,
  PendingBorrowingReportItem,
} from "@/features/reports/types"

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const [userCounts, bookCounts, copyCounts, borrowingCounts, extCounts, overdueCounts, fineCounts] =
    await Promise.all([
      db.execute<
        (RowDataPacket & { members: number; admins: number })[]
      >(
        `SELECT
           SUM(CASE WHEN User_Role = 'User' THEN 1 ELSE 0 END) AS members,
           SUM(CASE WHEN User_Role = 'Admin' THEN 1 ELSE 0 END) AS admins
         FROM \`USER\``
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
      db.execute<(RowDataPacket & { pendingExt: number })[]>(
        `SELECT COUNT(*) AS pendingExt
           FROM EXTENSION_REQUEST
          WHERE Approval_Status = 'Pending'`
      ),
      db.execute<(RowDataPacket & { overdueCnt: number })[]>(
        `SELECT COUNT(*) AS overdueCnt
           FROM BORROWING_DETAIL bd
           INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
          WHERE b.Borrowing_Status = 'Approved'
            AND bd.Return_Date IS NULL
            AND bd.Due_Date IS NOT NULL
            AND bd.Due_Date < CURDATE()`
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

  const u = userCounts[0][0]
  const bk = bookCounts[0][0]
  const cp = copyCounts[0][0]
  const br = borrowingCounts[0][0]
  const ex = extCounts[0][0]
  const ov = overdueCounts[0][0]
  const fn = fineCounts[0][0]

  return {
    totalMembers: Number(u?.members ?? 0),
    totalAdmins: Number(u?.admins ?? 0),
    totalTitles: Number(bk?.totalTitles ?? 0),
    totalCopies: Number(cp?.totalCopies ?? 0),
    availableCopies: Number(cp?.availableCopies ?? 0),
    borrowedCopies: Number(cp?.borrowedCopies ?? 0),
    pendingBorrowingsCount: Number(br?.pendingCount ?? 0),
    activeLoansCount: Number(br?.activeCount ?? 0),
    pendingExtensionsCount: Number(ex?.pendingExt ?? 0),
    overdueCopiesCount: Number(ov?.overdueCnt ?? 0),
    unpaidFinesCount: Number(fn?.unpaidCount ?? 0),
    unpaidFinesTotal: Number(fn?.unpaidTotal ?? 0),
    paidFinesTotal: Number(fn?.paidTotal ?? 0),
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
    `SELECT bd.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            c.Category_Name,
            bk.ISBN,
            u.Full_Name,
            u.Email,
            b.Borrowing_Date,
            bd.Due_Date
       FROM BORROWING_DETAIL bd
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN CATEGORY c ON bk.Category_ID = c.Category_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
      WHERE b.Borrowing_Status = 'Approved'
        AND bd.Return_Date IS NULL
      ORDER BY bd.Due_Date ASC, bd.Detail_ID ASC`
  )

  return rows.map((r) => ({
    detailId: r.Detail_ID,
    borrowingId: r.Borrowing_ID,
    copyId: r.Copy_ID,
    bookTitle: r.Title,
    categoryName: r.Category_Name,
    isbn: r.ISBN,
    memberName: r.Full_Name,
    memberEmail: r.Email,
    borrowingDate: r.Borrowing_Date,
    dueDate: r.Due_Date,
    overdueDays: calculateOverdueDays(r.Due_Date),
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
    `SELECT b.Borrowing_ID,
            u.Full_Name,
            u.Email,
            b.Request_Date,
            COUNT(bd.Detail_ID) AS Copy_Count,
            GROUP_CONCAT(bk.Title ORDER BY bd.Detail_ID SEPARATOR '; ') AS Book_Titles
       FROM BORROWING b
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
       LEFT JOIN BORROWING_DETAIL bd ON b.Borrowing_ID = bd.Borrowing_ID
       LEFT JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       LEFT JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
      WHERE b.Borrowing_Status = 'Pending'
      GROUP BY b.Borrowing_ID, u.Full_Name, u.Email, b.Request_Date
      ORDER BY b.Request_Date ASC, b.Borrowing_ID ASC`
  )

  return rows.map((r) => ({
    borrowingId: r.Borrowing_ID,
    memberName: r.Full_Name,
    memberEmail: r.Email,
    requestDate: r.Request_Date,
    copyCount: Number(r.Copy_Count ?? 0),
    bookTitles: r.Book_Titles ?? "—",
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
    `SELECT c.Category_ID,
            c.Category_Name,
            COUNT(DISTINCT bk.Book_ID) AS Title_Count,
            COUNT(bc.Copy_ID) AS Total_Copies,
            SUM(CASE WHEN bc.Availability_Status = 'Available' THEN 1 ELSE 0 END) AS Available_Copies,
            SUM(CASE WHEN bc.Availability_Status = 'Borrowed' THEN 1 ELSE 0 END) AS Borrowed_Copies
       FROM CATEGORY c
       LEFT JOIN BOOK bk ON bk.Category_ID = c.Category_ID
       LEFT JOIN BOOK_COPY bc ON bc.Book_ID = bk.Book_ID
      GROUP BY c.Category_ID, c.Category_Name
      ORDER BY c.Category_Name ASC`
  )

  return rows.map((r) => ({
    categoryId: r.Category_ID,
    categoryName: r.Category_Name,
    titleCount: Number(r.Title_Count ?? 0),
    totalCopies: Number(r.Total_Copies ?? 0),
    availableCopies: Number(r.Available_Copies ?? 0),
    borrowedCopies: Number(r.Borrowed_Copies ?? 0),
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
      .filter((e) => e.approvalStatus === "Pending")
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
    pendingExtensions: allExtensions.filter((e) => e.approvalStatus === "Pending"),
    overdueLoans,
    fines,
    categorySummary,
  }
}
