import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise"
import { db, withTransaction } from "@/db/db"
import { diffDaysISO, getTodayISO, MAX_EXTENSION_DAYS } from "@/lib/format"
import { getMemberEligibility } from "@/features/borrowing/queries/borrowing.queries"
import type {
  ExtensionApprovalStatus,
  ExtensionRequestRecord,
} from "@/features/extensions/types"

interface ExtensionRow extends RowDataPacket {
  Extension_ID: number
  Detail_ID: number
  Borrowing_ID: number
  Copy_ID: number
  Title: string
  ISBN: string
  User_ID: number
  Member_Name: string
  Member_Email: string
  Current_Due_Date: string | null
  Request_Date: string
  Requested_Due_Date: string
  Approval_Status: ExtensionApprovalStatus
  Admin_ID: number | null
  Admin_Name: string | null
  Return_Date: string | null
}

function mapExtensionRow(row: ExtensionRow): ExtensionRequestRecord {
  return {
    extensionId: row.Extension_ID,
    detailId: row.Detail_ID,
    borrowingId: row.Borrowing_ID,
    copyId: row.Copy_ID,
    bookTitle: row.Title,
    isbn: row.ISBN,
    userId: row.User_ID,
    memberName: row.Member_Name,
    memberEmail: row.Member_Email,
    currentDueDate: row.Current_Due_Date,
    requestDate: row.Request_Date,
    requestedDueDate: row.Requested_Due_Date,
    approvalStatus: row.Approval_Status,
    adminId: row.Admin_ID,
    adminName: row.Admin_Name,
    returnDate: row.Return_Date,
  }
}

export async function getAllExtensionRequests(): Promise<ExtensionRequestRecord[]> {
  const [rows] = await db.execute<ExtensionRow[]>(
    `SELECT EXTENSION_REQUEST.Extension_ID,
            EXTENSION_REQUEST.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            member_user.Full_Name AS Member_Name,
            member_user.Email AS Member_Email,
            BORROWING_DETAIL.Due_Date AS Current_Due_Date,
            EXTENSION_REQUEST.Request_Date,
            EXTENSION_REQUEST.Requested_Due_Date,
            EXTENSION_REQUEST.Approval_Status,
            EXTENSION_REQUEST.Admin_ID,
            admin_user.Full_Name AS Admin_Name,
            BORROWING_DETAIL.Return_Date
       FROM EXTENSION_REQUEST
       INNER JOIN BORROWING_DETAIL ON EXTENSION_REQUEST.Detail_ID = BORROWING_DETAIL.Detail_ID
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER AS member_user ON BORROWING.User_ID = member_user.User_ID
       LEFT JOIN USER AS admin_user ON EXTENSION_REQUEST.Admin_ID = admin_user.User_ID
      ORDER BY FIELD(EXTENSION_REQUEST.Approval_Status, 'Pending', 'Approved', 'Rejected'),
               EXTENSION_REQUEST.Extension_ID DESC`
  )
  return rows.map(mapExtensionRow)
}

export async function getMemberExtensionRequests(
  userId: number
): Promise<ExtensionRequestRecord[]> {
  const [rows] = await db.execute<ExtensionRow[]>(
    `SELECT EXTENSION_REQUEST.Extension_ID,
            EXTENSION_REQUEST.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            member_user.Full_Name AS Member_Name,
            member_user.Email AS Member_Email,
            BORROWING_DETAIL.Due_Date AS Current_Due_Date,
            EXTENSION_REQUEST.Request_Date,
            EXTENSION_REQUEST.Requested_Due_Date,
            EXTENSION_REQUEST.Approval_Status,
            EXTENSION_REQUEST.Admin_ID,
            admin_user.Full_Name AS Admin_Name,
            BORROWING_DETAIL.Return_Date
       FROM EXTENSION_REQUEST
       INNER JOIN BORROWING_DETAIL ON EXTENSION_REQUEST.Detail_ID = BORROWING_DETAIL.Detail_ID
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER AS member_user ON BORROWING.User_ID = member_user.User_ID
       LEFT JOIN USER AS admin_user ON EXTENSION_REQUEST.Admin_ID = admin_user.User_ID
      WHERE BORROWING.User_ID = ?
      ORDER BY EXTENSION_REQUEST.Extension_ID DESC`,
    [userId]
  )
  return rows.map(mapExtensionRow)
}

function isValidCalendarDateISO(dateISO: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false
  const [year, month, day] = dateISO.split("-").map(Number)
  const parsedDate = new Date(Date.UTC(year, month - 1, day))
  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  )
}

export async function createExtensionRequestTransaction(
  userId: number,
  detailId: number,
  requestedDueDate: string
): Promise<number> {
  if (!isValidCalendarDateISO(requestedDueDate)) {
    throw new Error("Please select a valid calendar date for the requested due date.")
  }

  return withTransaction(async (connection) => {
    // Check Business Rule 4 (no overdue books or unpaid fines) inside transaction
    const eligibility = await getMemberEligibility(userId, connection)
    if (eligibility.isBlocked) {
      throw new Error(
        `Extension blocked by Business Rule 4: ${eligibility.blockReasons.join(" ")}`
      )
    }
    const [rows] = await connection.execute<
      (RowDataPacket & {
        Detail_ID: number
        User_ID: number
        Borrowing_Status: string
        Due_Date: string | null
        Return_Date: string | null
      })[]
    >(
      `SELECT BORROWING_DETAIL.Detail_ID,
              BORROWING.User_ID,
              BORROWING.Borrowing_Status,
              BORROWING_DETAIL.Due_Date,
              BORROWING_DETAIL.Return_Date
         FROM BORROWING_DETAIL
         INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
        WHERE BORROWING_DETAIL.Detail_ID = ?
          FOR UPDATE`,
      [detailId]
    )

    const detail = rows[0]
    if (!detail || detail.User_ID !== userId) {
      throw new Error("Borrowed book record not found.")
    }
    if (detail.Borrowing_Status !== "Approved" || detail.Return_Date !== null) {
      throw new Error("Extensions can only be requested for active borrowed books.")
    }
    if (!detail.Due_Date) {
      throw new Error("This borrowing record does not have an assigned due date yet.")
    }

    const today = getTodayISO()
    if (diffDaysISO(today, detail.Due_Date) > 0) {
      throw new Error("Cannot request an extension because this book is already overdue.")
    }

    const addedDays = diffDaysISO(requestedDueDate, detail.Due_Date)
    if (addedDays < 1 || addedDays > MAX_EXTENSION_DAYS) {
      throw new Error(
        `Requested due date must be between 1 and ${MAX_EXTENSION_DAYS} days after the current due date (${detail.Due_Date}).`
      )
    }

    // Prevent duplicate pending request for same copy
    const [existingRows] = await connection.execute<
      (RowDataPacket & { pending_count: number })[]
    >(
      `SELECT COUNT(*) AS pending_count
         FROM EXTENSION_REQUEST
        WHERE Detail_ID = ? AND Approval_Status = 'Pending'`,
      [detailId]
    )
    if (Number(existingRows[0]?.pending_count ?? 0) > 0) {
      throw new Error("There is already a pending extension request for this book copy.")
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO EXTENSION_REQUEST (Detail_ID, Admin_ID, Request_Date, Requested_Due_Date, Approval_Status)
       VALUES (?, NULL, CURDATE(), ?, 'Pending')`,
      [detailId, requestedDueDate]
    )
    return insertResult.insertId
  })
}

export async function reviewExtensionRequestTransaction(
  adminId: number,
  extensionId: number,
  decision: "Approved" | "Rejected"
): Promise<void> {
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute<
      (RowDataPacket & {
        Extension_ID: number
        Detail_ID: number
        User_ID: number
        Requested_Due_Date: string
        Approval_Status: ExtensionApprovalStatus
        Return_Date: string | null
      })[]
    >(
      `SELECT EXTENSION_REQUEST.Extension_ID,
              EXTENSION_REQUEST.Detail_ID,
              BORROWING.User_ID,
              EXTENSION_REQUEST.Requested_Due_Date,
              EXTENSION_REQUEST.Approval_Status,
              BORROWING_DETAIL.Return_Date
         FROM EXTENSION_REQUEST
         INNER JOIN BORROWING_DETAIL ON EXTENSION_REQUEST.Detail_ID = BORROWING_DETAIL.Detail_ID
         INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
        WHERE EXTENSION_REQUEST.Extension_ID = ?
          FOR UPDATE`,
      [extensionId]
    )

    const extensionRequest = rows[0]
    if (!extensionRequest) {
      throw new Error("Extension request not found.")
    }
    if (extensionRequest.Approval_Status !== "Pending") {
      throw new Error("This extension request has already been processed.")
    }

    if (decision === "Approved") {
      if (extensionRequest.Return_Date !== null) {
        throw new Error("Cannot approve extension because the copy has already been returned.")
      }
      const eligibility = await getMemberEligibility(extensionRequest.User_ID, connection)
      if (eligibility.isBlocked) {
        throw new Error(
          `Cannot approve: member currently has overdue books or unpaid fines (${eligibility.blockReasons.join(" ")}).`
        )
      }

      // Atomically update EXTENSION_REQUEST and BORROWING_DETAIL.Due_Date
      await connection.execute(
        `UPDATE EXTENSION_REQUEST
            SET Approval_Status = 'Approved', Admin_ID = ?
          WHERE Extension_ID = ?`,
        [adminId, extensionId]
      )
      await connection.execute(
        `UPDATE BORROWING_DETAIL
            SET Due_Date = ?
          WHERE Detail_ID = ?`,
        [extensionRequest.Requested_Due_Date, extensionRequest.Detail_ID]
      )
    } else {
      await connection.execute(
        `UPDATE EXTENSION_REQUEST
            SET Approval_Status = 'Rejected', Admin_ID = ?
          WHERE Extension_ID = ?`,
        [adminId, extensionId]
      )
    }
  })
}
