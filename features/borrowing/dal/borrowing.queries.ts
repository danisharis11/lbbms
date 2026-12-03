import "server-only"
import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise"
import { db, withTransaction } from "@/dal/db"
import {
  calculateFineAmount,
  calculateOverdueDays,
  getTodayISO,
  MAX_BORROWING_LIMIT,
  STANDARD_BORROWING_DAYS,
} from "@/lib/format"
import type { MemberEligibility } from "@/components/shared/quota-meter"
import type {
  BorrowingDetailItem,
  BorrowingRecord,
  BorrowingStatus,
} from "@/features/borrowing/types"

interface EligibilityCountRow extends RowDataPacket {
  active_borrowed: number
  pending_requested: number
  overdue_count: number
  unpaid_fine_count: number
  unpaid_fine_total: number
}

interface BorrowingHeaderRow extends RowDataPacket {
  Borrowing_ID: number
  User_ID: number
  Member_Name: string
  Member_Email: string
  Member_Contact: string
  Admin_ID: number | null
  Admin_Name: string | null
  Request_Date: string
  Approval_Date: string | null
  Borrowing_Date: string | null
  Borrowing_Status: BorrowingStatus
}

interface BorrowingDetailRow extends RowDataPacket {
  Detail_ID: number
  Borrowing_ID: number
  Copy_ID: number
  Book_ID: number
  Title: string
  Author: string
  Category_Name: string
  ISBN: string
  Availability_Status: "Available" | "Borrowed"
  Due_Date: string | null
  Return_Date: string | null
  Pending_Extension_ID: number | null
  Fine_ID: number | null
  Fine_Amount: number | null
  Payment_Status: "Unpaid" | "Paid" | null
}

async function queryEligibility(
  executor: Pick<Pool, "execute"> | Pick<PoolConnection, "execute">,
  userId: number
): Promise<MemberEligibility> {
  const [rows] = await executor.execute<EligibilityCountRow[]>(
    `SELECT
       (SELECT COUNT(*)
          FROM BORROWING_DETAIL bd
          INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         WHERE b.User_ID = ?
           AND b.Borrowing_Status = 'Approved'
           AND bd.Return_Date IS NULL) AS active_borrowed,
       (SELECT COUNT(*)
          FROM BORROWING_DETAIL bd
          INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         WHERE b.User_ID = ?
           AND b.Borrowing_Status = 'Pending') AS pending_requested,
       (SELECT COUNT(*)
          FROM BORROWING_DETAIL bd
          INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         WHERE b.User_ID = ?
           AND b.Borrowing_Status = 'Approved'
           AND bd.Return_Date IS NULL
           AND bd.Due_Date < CURDATE()) AS overdue_count,
       (SELECT COUNT(*)
          FROM FINE f
          INNER JOIN BORROWING_DETAIL bd ON f.Detail_ID = bd.Detail_ID
          INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         WHERE b.User_ID = ?
           AND f.Payment_Status = 'Unpaid') AS unpaid_fine_count,
       (SELECT COALESCE(SUM(f.Fine_Amount), 0)
          FROM FINE f
          INNER JOIN BORROWING_DETAIL bd ON f.Detail_ID = bd.Detail_ID
          INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         WHERE b.User_ID = ?
           AND f.Payment_Status = 'Unpaid') AS unpaid_fine_total`,
    [userId, userId, userId, userId, userId]
  )

  const r = rows[0]
  const activeBorrowedCount = Number(r?.active_borrowed ?? 0)
  const pendingRequestCount = Number(r?.pending_requested ?? 0)
  const overdueCount = Number(r?.overdue_count ?? 0)
  const unpaidFineCount = Number(r?.unpaid_fine_count ?? 0)
  const unpaidFineTotal = Number(r?.unpaid_fine_total ?? 0)
  const usedQuota = activeBorrowedCount + pendingRequestCount
  const remainingQuota = Math.max(0, MAX_BORROWING_LIMIT - usedQuota)

  const blockReasons: string[] = []
  if (overdueCount > 0) {
    blockReasons.push(`You have ${overdueCount} overdue book copy(s) to return.`)
  }
  if (unpaidFineCount > 0) {
    blockReasons.push(
      `You have ${unpaidFineCount} unpaid fine(s) totaling RM ${unpaidFineTotal.toFixed(2)}.`
    )
  }

  return {
    activeBorrowedCount,
    pendingRequestCount,
    usedQuota,
    remainingQuota,
    overdueCount,
    unpaidFineCount,
    unpaidFineTotal,
    isBlocked: blockReasons.length > 0,
    blockReasons,
  }
}

export async function getMemberEligibility(
  userId: number
): Promise<MemberEligibility> {
  return queryEligibility(db, userId)
}

async function hydrateBorrowings(
  headers: BorrowingHeaderRow[]
): Promise<BorrowingRecord[]> {
  if (headers.length === 0) return []

  const ids = headers.map((h) => h.Borrowing_ID)
  const placeholders = ids.map(() => "?").join(",")

  const [details] = await db.execute<BorrowingDetailRow[]>(
    `SELECT bd.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Book_ID,
            bk.Title,
            bk.Author,
            c.Category_Name,
            bk.ISBN,
            bc.Availability_Status,
            bd.Due_Date,
            bd.Return_Date,
            (SELECT er.Extension_ID
               FROM EXTENSION_REQUEST er
              WHERE er.Detail_ID = bd.Detail_ID
                AND er.Approval_Status = 'Pending'
              LIMIT 1) AS Pending_Extension_ID,
            f.Fine_ID,
            f.Fine_Amount,
            f.Payment_Status
       FROM BORROWING_DETAIL bd
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN CATEGORY c ON bk.Category_ID = c.Category_ID
       LEFT JOIN FINE f ON f.Detail_ID = bd.Detail_ID
      WHERE bd.Borrowing_ID IN (${placeholders})
      ORDER BY bd.Detail_ID ASC`,
    ids
  )

  const itemsByBorrowing = new Map<number, BorrowingDetailItem[]>()
  for (const d of details) {
    const refDate = d.Return_Date ?? getTodayISO()
    const overdueDays =
      d.Due_Date ? calculateOverdueDays(d.Due_Date, refDate) : 0
    const isOverdue = !d.Return_Date && overdueDays > 0

    const list = itemsByBorrowing.get(d.Borrowing_ID) ?? []
    list.push({
      detailId: d.Detail_ID,
      borrowingId: d.Borrowing_ID,
      copyId: d.Copy_ID,
      bookId: d.Book_ID,
      bookTitle: d.Title,
      bookAuthor: d.Author,
      categoryName: d.Category_Name,
      isbn: d.ISBN,
      copyStatus: d.Availability_Status,
      dueDate: d.Due_Date,
      returnDate: d.Return_Date,
      overdueDays,
      isOverdue,
      pendingExtensionId: d.Pending_Extension_ID,
      fineId: d.Fine_ID,
      fineAmount: d.Fine_Amount !== null ? Number(d.Fine_Amount) : null,
      finePaymentStatus: d.Payment_Status,
    })
    itemsByBorrowing.set(d.Borrowing_ID, list)
  }

  return headers.map((h) => ({
    borrowingId: h.Borrowing_ID,
    userId: h.User_ID,
    memberName: h.Member_Name,
    memberEmail: h.Member_Email,
    memberContact: h.Member_Contact,
    adminId: h.Admin_ID,
    adminName: h.Admin_Name,
    requestDate: h.Request_Date,
    approvalDate: h.Approval_Date,
    borrowingDate: h.Borrowing_Date,
    borrowingStatus: h.Borrowing_Status,
    items: itemsByBorrowing.get(h.Borrowing_ID) ?? [],
  }))
}

export async function getMemberBorrowings(
  userId: number
): Promise<BorrowingRecord[]> {
  const [headers] = await db.execute<BorrowingHeaderRow[]>(
    `SELECT b.Borrowing_ID,
            b.User_ID,
            u.Full_Name AS Member_Name,
            u.Email AS Member_Email,
            u.Contact_Number AS Member_Contact,
            b.Admin_ID,
            a.Full_Name AS Admin_Name,
            b.Request_Date,
            b.Approval_Date,
            b.Borrowing_Date,
            b.Borrowing_Status
       FROM BORROWING b
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
       LEFT JOIN \`USER\` a ON b.Admin_ID = a.User_ID
      WHERE b.User_ID = ?
      ORDER BY b.Borrowing_ID DESC`,
    [userId]
  )
  return hydrateBorrowings(headers)
}

export async function getAllBorrowings(): Promise<BorrowingRecord[]> {
  const [headers] = await db.execute<BorrowingHeaderRow[]>(
    `SELECT b.Borrowing_ID,
            b.User_ID,
            u.Full_Name AS Member_Name,
            u.Email AS Member_Email,
            u.Contact_Number AS Member_Contact,
            b.Admin_ID,
            a.Full_Name AS Admin_Name,
            b.Request_Date,
            b.Approval_Date,
            b.Borrowing_Date,
            b.Borrowing_Status
       FROM BORROWING b
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
       LEFT JOIN \`USER\` a ON b.Admin_ID = a.User_ID
      ORDER BY FIELD(b.Borrowing_Status, 'Pending', 'Approved', 'Returned', 'Rejected', 'Cancelled'),
               b.Borrowing_ID DESC`
  )
  return hydrateBorrowings(headers)
}

export async function submitBorrowingTransaction(
  userId: number,
  rawCopyIds: number[]
): Promise<number> {
  const uniqueCopyIds = Array.from(new Set(rawCopyIds))

  return withTransaction(async (conn) => {
    // 1. Check Business Rules 1 & 4 inside transaction
    const eligibility = await queryEligibility(conn, userId)
    if (eligibility.isBlocked) {
      throw new Error(eligibility.blockReasons.join(" "))
    }
    if (eligibility.usedQuota + uniqueCopyIds.length > MAX_BORROWING_LIMIT) {
      throw new Error(
        `Maximum borrowing limit is ${MAX_BORROWING_LIMIT} book copies. You have ${eligibility.remainingQuota} slot(s) remaining.`
      )
    }

    // 2. Lock requested BOOK_COPY rows and ensure all are Available (Rule 3)
    const placeholders = uniqueCopyIds.map(() => "?").join(",")
    const [copies] = await conn.execute<
      (RowDataPacket & { Copy_ID: number; Availability_Status: string })[]
    >(
      `SELECT Copy_ID, Availability_Status
         FROM BOOK_COPY
        WHERE Copy_ID IN (${placeholders})
          FOR UPDATE`,
      uniqueCopyIds
    )

    if (copies.length !== uniqueCopyIds.length) {
      throw new Error("One or more selected book copies no longer exist.")
    }

    const unavailable = copies.find((c) => c.Availability_Status !== "Available")
    if (unavailable) {
      throw new Error(
        `Copy #${unavailable.Copy_ID} is no longer available. Please refresh the catalog.`
      )
    }

    // 3. Insert BORROWING header (Pending, Admin_ID = NULL)
    const [borrowingRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO BORROWING (User_ID, Admin_ID, Request_Date, Approval_Date, Borrowing_Date, Borrowing_Status)
       VALUES (?, NULL, CURDATE(), NULL, NULL, 'Pending')`,
      [userId]
    )
    const borrowingId = borrowingRes.insertId

    // 4. Insert associative BORROWING_DETAIL rows (also checked by MySQL trigger!)
    for (const copyId of uniqueCopyIds) {
      await conn.execute(
        `INSERT INTO BORROWING_DETAIL (Borrowing_ID, Copy_ID, Due_Date, Return_Date)
         VALUES (?, ?, NULL, NULL)`,
        [borrowingId, copyId]
      )
    }

    return borrowingId
  })
}

export async function cancelPendingBorrowingTransaction(
  userId: number,
  borrowingId: number
): Promise<void> {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & { User_ID: number; Borrowing_Status: BorrowingStatus })[]
    >(
      `SELECT User_ID, Borrowing_Status
         FROM BORROWING
        WHERE Borrowing_ID = ?
          FOR UPDATE`,
      [borrowingId]
    )
    const row = rows[0]
    if (!row || row.User_ID !== userId) {
      throw new Error("Borrowing request not found.")
    }
    if (row.Borrowing_Status !== "Pending") {
      throw new Error(
        "Only pending borrowing requests can be cancelled (Business Rule 5)."
      )
    }

    await conn.execute(
      `UPDATE BORROWING SET Borrowing_Status = 'Cancelled' WHERE Borrowing_ID = ?`,
      [borrowingId]
    )
  })
}

export async function approveBorrowingTransaction(
  adminId: number,
  borrowingId: number
): Promise<void> {
  await withTransaction(async (conn) => {
    const [bRows] = await conn.execute<
      (RowDataPacket & { User_ID: number; Borrowing_Status: BorrowingStatus })[]
    >(
      `SELECT User_ID, Borrowing_Status
         FROM BORROWING
        WHERE Borrowing_ID = ?
          FOR UPDATE`,
      [borrowingId]
    )
    const borrowing = bRows[0]
    if (!borrowing) {
      throw new Error("Borrowing request not found.")
    }
    if (borrowing.Borrowing_Status !== "Pending") {
      throw new Error("Only pending requests can be approved.")
    }

    // Re-check member eligibility (Rule 4)
    const eligibility = await queryEligibility(conn, borrowing.User_ID)
    if (eligibility.isBlocked) {
      throw new Error(
        `Cannot approve: member currently has overdue books or unpaid fines (${eligibility.blockReasons.join(" ")}).`
      )
    }

    // Lock child copies and verify concurrency safety (Rules 3 & 7)
    const [detailRows] = await conn.execute<
      (RowDataPacket & {
        Detail_ID: number
        Copy_ID: number
        Availability_Status: string
      })[]
    >(
      `SELECT bd.Detail_ID, bd.Copy_ID, bc.Availability_Status
         FROM BORROWING_DETAIL bd
         INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
        WHERE bd.Borrowing_ID = ?
          FOR UPDATE`,
      [borrowingId]
    )

    if (detailRows.length === 0) {
      throw new Error("Borrowing request has no book copies attached.")
    }

    for (const item of detailRows) {
      if (item.Availability_Status !== "Available") {
        throw new Error(
          `Cannot approve: Copy #${item.Copy_ID} is already Borrowed by another active loan (Rule 3 & Rule 7).`
        )
      }
      const [conflict] = await conn.execute<(RowDataPacket & { cnt: number })[]>(
        `SELECT COUNT(*) AS cnt
           FROM BORROWING_DETAIL bd
           INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
          WHERE bd.Copy_ID = ?
            AND b.Borrowing_Status = 'Approved'
            AND bd.Return_Date IS NULL`,
        [item.Copy_ID]
      )
      if (Number(conflict[0]?.cnt ?? 0) > 0) {
        throw new Error(
          `Cannot approve: Copy #${item.Copy_ID} already has an active borrowing record.`
        )
      }
    }

    // Approve borrowing header
    await conn.execute(
      `UPDATE BORROWING
          SET Admin_ID = ?,
              Approval_Date = CURDATE(),
              Borrowing_Date = CURDATE(),
              Borrowing_Status = 'Approved'
        WHERE Borrowing_ID = ?`,
      [adminId, borrowingId]
    )

    // Assign 14-day due date per copy (Rule 2) and flip copy status to Borrowed (Rule 3)
    await conn.execute(
      `UPDATE BORROWING_DETAIL
          SET Due_Date = DATE_ADD(CURDATE(), INTERVAL ? DAY)
        WHERE Borrowing_ID = ?`,
      [STANDARD_BORROWING_DAYS, borrowingId]
    )

    const copyIds = detailRows.map((d) => d.Copy_ID)
    const placeholders = copyIds.map(() => "?").join(",")
    await conn.execute(
      `UPDATE BOOK_COPY
          SET Availability_Status = 'Borrowed'
        WHERE Copy_ID IN (${placeholders})`,
      copyIds
    )
  })
}

export async function rejectBorrowingTransaction(
  adminId: number,
  borrowingId: number
): Promise<void> {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & { Borrowing_Status: BorrowingStatus })[]
    >(
      `SELECT Borrowing_Status FROM BORROWING WHERE Borrowing_ID = ? FOR UPDATE`,
      [borrowingId]
    )
    if (!rows[0]) {
      throw new Error("Borrowing request not found.")
    }
    if (rows[0].Borrowing_Status !== "Pending") {
      throw new Error("Only pending requests can be rejected.")
    }

    await conn.execute(
      `UPDATE BORROWING
          SET Admin_ID = ?,
              Approval_Date = CURDATE(),
              Borrowing_Status = 'Rejected'
        WHERE Borrowing_ID = ?`,
      [adminId, borrowingId]
    )
  })
}

export interface ReturnCopyResult {
  copyId: number
  bookTitle: string
  memberName: string
  memberEmail: string
  dueDate: string
  returnDate: string
  overdueDays: number
  fineAmount: number
  borrowingCompleted: boolean
}

export async function returnBookCopyTransaction(
  detailId: number
): Promise<ReturnCopyResult> {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & {
        Detail_ID: number
        Borrowing_ID: number
        Copy_ID: number
        Due_Date: string | null
        Return_Date: string | null
        Borrowing_Status: BorrowingStatus
        Title: string
        Member_Name: string
        Member_Email: string
      })[]
    >(
      `SELECT bd.Detail_ID,
              bd.Borrowing_ID,
              bd.Copy_ID,
              bd.Due_Date,
              bd.Return_Date,
              b.Borrowing_Status,
              bk.Title,
              u.Full_Name AS Member_Name,
              u.Email AS Member_Email
         FROM BORROWING_DETAIL bd
         INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
         INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
         INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
         INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
        WHERE bd.Detail_ID = ?
          FOR UPDATE`,
      [detailId]
    )

    const item = rows[0]
    if (!item) {
      throw new Error("Borrowing detail record not found.")
    }
    if (item.Borrowing_Status !== "Approved" || item.Return_Date !== null) {
      throw new Error("This book copy has already been returned or is not active.")
    }

    const today = getTodayISO()
    const dueDate = item.Due_Date ?? today
    const overdueDays = calculateOverdueDays(dueDate, today)
    const fineAmount = calculateFineAmount(overdueDays)

    // 1. Record Return_Date
    await conn.execute(
      `UPDATE BORROWING_DETAIL SET Return_Date = CURDATE() WHERE Detail_ID = ?`,
      [detailId]
    )

    // 2. Restore BOOK_COPY to Available
    await conn.execute(
      `UPDATE BOOK_COPY SET Availability_Status = 'Available' WHERE Copy_ID = ?`,
      [item.Copy_ID]
    )

    // 3. Reject any still-pending extension request on this returned copy
    await conn.execute(
      `UPDATE EXTENSION_REQUEST
          SET Approval_Status = 'Rejected'
        WHERE Detail_ID = ? AND Approval_Status = 'Pending'`,
      [detailId]
    )

    // 4. If returned late, create FINE record (RM 0.50/day, Rule 6)
    if (overdueDays > 0 && fineAmount > 0) {
      await conn.execute(
        `INSERT INTO FINE (Detail_ID, Fine_Amount, Fine_Date, Payment_Status)
         VALUES (?, ?, CURDATE(), 'Unpaid')
         ON DUPLICATE KEY UPDATE Fine_Amount = VALUES(Fine_Amount), Fine_Date = CURDATE()`,
        [detailId, fineAmount]
      )
    }

    // 5. If all copies in this BORROWING are now returned, mark header Returned
    const [remaining] = await conn.execute<(RowDataPacket & { cnt: number })[]>(
      `SELECT COUNT(*) AS cnt
         FROM BORROWING_DETAIL
        WHERE Borrowing_ID = ? AND Return_Date IS NULL`,
      [item.Borrowing_ID]
    )

    const borrowingCompleted = Number(remaining[0]?.cnt ?? 0) === 0
    if (borrowingCompleted) {
      await conn.execute(
        `UPDATE BORROWING SET Borrowing_Status = 'Returned' WHERE Borrowing_ID = ?`,
        [item.Borrowing_ID]
      )
    }

    return {
      copyId: item.Copy_ID,
      bookTitle: item.Title,
      memberName: item.Member_Name,
      memberEmail: item.Member_Email,
      dueDate,
      returnDate: today,
      overdueDays,
      fineAmount,
      borrowingCompleted,
    }
  })
}
