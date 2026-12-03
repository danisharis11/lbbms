import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2"
import { db, withTransaction } from "@/dal/db"
import { diffDaysISO, getTodayISO, MAX_EXTENSION_DAYS } from "@/lib/format"
import { getMemberEligibility } from "@/features/borrowing/dal/borrowing.queries"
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

function mapExtensionRow(r: ExtensionRow): ExtensionRequestRecord {
  return {
    extensionId: r.Extension_ID,
    detailId: r.Detail_ID,
    borrowingId: r.Borrowing_ID,
    copyId: r.Copy_ID,
    bookTitle: r.Title,
    isbn: r.ISBN,
    userId: r.User_ID,
    memberName: r.Member_Name,
    memberEmail: r.Member_Email,
    currentDueDate: r.Current_Due_Date,
    requestDate: r.Request_Date,
    requestedDueDate: r.Requested_Due_Date,
    approvalStatus: r.Approval_Status,
    adminId: r.Admin_ID,
    adminName: r.Admin_Name,
    returnDate: r.Return_Date,
  }
}

export async function getAllExtensionRequests(): Promise<ExtensionRequestRecord[]> {
  const [rows] = await db.execute<ExtensionRow[]>(
    `SELECT er.Extension_ID,
            er.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name AS Member_Name,
            u.Email AS Member_Email,
            bd.Due_Date AS Current_Due_Date,
            er.Request_Date,
            er.Requested_Due_Date,
            er.Approval_Status,
            er.Admin_ID,
            a.Full_Name AS Admin_Name,
            bd.Return_Date
       FROM EXTENSION_REQUEST er
       INNER JOIN BORROWING_DETAIL bd ON er.Detail_ID = bd.Detail_ID
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
       LEFT JOIN \`USER\` a ON er.Admin_ID = a.User_ID
      ORDER BY FIELD(er.Approval_Status, 'Pending', 'Approved', 'Rejected'),
               er.Extension_ID DESC`
  )
  return rows.map(mapExtensionRow)
}

export async function getMemberExtensionRequests(
  userId: number
): Promise<ExtensionRequestRecord[]> {
  const [rows] = await db.execute<ExtensionRow[]>(
    `SELECT er.Extension_ID,
            er.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name AS Member_Name,
            u.Email AS Member_Email,
            bd.Due_Date AS Current_Due_Date,
            er.Request_Date,
            er.Requested_Due_Date,
            er.Approval_Status,
            er.Admin_ID,
            a.Full_Name AS Admin_Name,
            bd.Return_Date
       FROM EXTENSION_REQUEST er
       INNER JOIN BORROWING_DETAIL bd ON er.Detail_ID = bd.Detail_ID
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
       LEFT JOIN \`USER\` a ON er.Admin_ID = a.User_ID
      WHERE b.User_ID = ?
      ORDER BY er.Extension_ID DESC`,
    [userId]
  )
  return rows.map(mapExtensionRow)
}

export async function createExtensionRequestTransaction(
  userId: number,
  detailId: number,
  requestedDueDate: string
): Promise<number> {
  // Check Business Rule 4 (no overdue books or unpaid fines)
  const eligibility = await getMemberEligibility(userId)
  if (eligibility.isBlocked) {
    throw new Error(
      `Extension blocked by Business Rule 4: ${eligibility.blockReasons.join(" ")}`
    )
  }

  return withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & {
        Detail_ID: number
        User_ID: number
        Borrowing_Status: string
        Due_Date: string | null
        Return_Date: string | null
      })[]
    >(
      `SELECT bd.Detail_ID, b.User_ID, b.Borrowing_Status, bd.Due_Date, bd.Return_Date
         FROM BORROWING_DETAIL bd
         INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
        WHERE bd.Detail_ID = ?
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
    const [existing] = await conn.execute<(RowDataPacket & { cnt: number })[]>(
      `SELECT COUNT(*) AS cnt
         FROM EXTENSION_REQUEST
        WHERE Detail_ID = ? AND Approval_Status = 'Pending'`,
      [detailId]
    )
    if (Number(existing[0]?.cnt ?? 0) > 0) {
      throw new Error("There is already a pending extension request for this book copy.")
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO EXTENSION_REQUEST (Detail_ID, Admin_ID, Request_Date, Requested_Due_Date, Approval_Status)
       VALUES (?, NULL, CURDATE(), ?, 'Pending')`,
      [detailId, requestedDueDate]
    )
    return res.insertId
  })
}

export async function reviewExtensionRequestTransaction(
  adminId: number,
  extensionId: number,
  decision: "Approved" | "Rejected"
): Promise<void> {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & {
        Extension_ID: number
        Detail_ID: number
        User_ID: number
        Requested_Due_Date: string
        Approval_Status: ExtensionApprovalStatus
        Return_Date: string | null
      })[]
    >(
      `SELECT er.Extension_ID,
              er.Detail_ID,
              b.User_ID,
              er.Requested_Due_Date,
              er.Approval_Status,
              bd.Return_Date
         FROM EXTENSION_REQUEST er
         INNER JOIN BORROWING_DETAIL bd ON er.Detail_ID = bd.Detail_ID
         INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
        WHERE er.Extension_ID = ?
          FOR UPDATE`,
      [extensionId]
    )

    const ext = rows[0]
    if (!ext) {
      throw new Error("Extension request not found.")
    }
    if (ext.Approval_Status !== "Pending") {
      throw new Error("This extension request has already been processed.")
    }

    if (decision === "Approved") {
      if (ext.Return_Date !== null) {
        throw new Error("Cannot approve extension because the copy has already been returned.")
      }
      const eligibility = await getMemberEligibility(ext.User_ID)
      if (eligibility.isBlocked) {
        throw new Error(
          `Cannot approve: member currently has overdue books or unpaid fines (${eligibility.blockReasons.join(" ")}).`
        )
      }

      // Atomically update EXTENSION_REQUEST and BORROWING_DETAIL.Due_Date
      await conn.execute(
        `UPDATE EXTENSION_REQUEST
            SET Approval_Status = 'Approved', Admin_ID = ?
          WHERE Extension_ID = ?`,
        [adminId, extensionId]
      )
      await conn.execute(
        `UPDATE BORROWING_DETAIL
            SET Due_Date = ?
          WHERE Detail_ID = ?`,
        [ext.Requested_Due_Date, ext.Detail_ID]
      )
    } else {
      await conn.execute(
        `UPDATE EXTENSION_REQUEST
            SET Approval_Status = 'Rejected', Admin_ID = ?
          WHERE Extension_ID = ?`,
        [adminId, extensionId]
      )
    }
  })
}
