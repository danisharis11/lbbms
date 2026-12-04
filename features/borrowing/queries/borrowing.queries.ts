import "server-only"
import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise"
import { db, withTransaction } from "@/db/db"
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
          FROM BORROWING_DETAIL
          INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         WHERE BORROWING.User_ID = ?
           AND BORROWING.Borrowing_Status = 'Approved'
           AND BORROWING_DETAIL.Return_Date IS NULL) AS active_borrowed,
       (SELECT COUNT(*)
          FROM BORROWING_DETAIL
          INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         WHERE BORROWING.User_ID = ?
           AND BORROWING.Borrowing_Status = 'Pending') AS pending_requested,
       (SELECT COUNT(*)
          FROM BORROWING_DETAIL
          INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         WHERE BORROWING.User_ID = ?
           AND BORROWING.Borrowing_Status = 'Approved'
           AND BORROWING_DETAIL.Return_Date IS NULL
           AND BORROWING_DETAIL.Due_Date < CURDATE()) AS overdue_count,
       (SELECT COUNT(*)
          FROM FINE
          INNER JOIN BORROWING_DETAIL ON FINE.Detail_ID = BORROWING_DETAIL.Detail_ID
          INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         WHERE BORROWING.User_ID = ?
           AND FINE.Payment_Status = 'Unpaid') AS unpaid_fine_count,
       (SELECT COALESCE(SUM(FINE.Fine_Amount), 0)
          FROM FINE
          INNER JOIN BORROWING_DETAIL ON FINE.Detail_ID = BORROWING_DETAIL.Detail_ID
          INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         WHERE BORROWING.User_ID = ?
           AND FINE.Payment_Status = 'Unpaid') AS unpaid_fine_total`,
    [userId, userId, userId, userId, userId]
  )

  const eligibilityRow = rows[0]
  const activeBorrowedCount = Number(eligibilityRow?.active_borrowed ?? 0)
  const pendingRequestCount = Number(eligibilityRow?.pending_requested ?? 0)
  const overdueCount = Number(eligibilityRow?.overdue_count ?? 0)
  const unpaidFineCount = Number(eligibilityRow?.unpaid_fine_count ?? 0)
  const unpaidFineTotal = Number(eligibilityRow?.unpaid_fine_total ?? 0)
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
  userId: number,
  executor: Pick<Pool, "execute"> | Pick<PoolConnection, "execute"> = db
): Promise<MemberEligibility> {
  return queryEligibility(executor, userId)
}

async function hydrateBorrowings(
  headers: BorrowingHeaderRow[]
): Promise<BorrowingRecord[]> {
  if (headers.length === 0) return []

  const ids = headers.map((header) => header.Borrowing_ID)
  const placeholders = ids.map(() => "?").join(",")

  const [details] = await db.execute<BorrowingDetailRow[]>(
    `SELECT BORROWING_DETAIL.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Book_ID,
            BOOK.Title,
            BOOK.Author,
            CATEGORY.Category_Name,
            BOOK.ISBN,
            BOOK_COPY.Availability_Status,
            BORROWING_DETAIL.Due_Date,
            BORROWING_DETAIL.Return_Date,
            (SELECT EXTENSION_REQUEST.Extension_ID
               FROM EXTENSION_REQUEST
              WHERE EXTENSION_REQUEST.Detail_ID = BORROWING_DETAIL.Detail_ID
                AND EXTENSION_REQUEST.Approval_Status = 'Pending'
              LIMIT 1) AS Pending_Extension_ID,
            FINE.Fine_ID,
            FINE.Fine_Amount,
            FINE.Payment_Status
       FROM BORROWING_DETAIL
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN CATEGORY ON BOOK.Category_ID = CATEGORY.Category_ID
       LEFT JOIN FINE ON FINE.Detail_ID = BORROWING_DETAIL.Detail_ID
      WHERE BORROWING_DETAIL.Borrowing_ID IN (${placeholders})
      ORDER BY BORROWING_DETAIL.Detail_ID ASC`,
    ids
  )

  const itemsByBorrowing = new Map<number, BorrowingDetailItem[]>()
  for (const detail of details) {
    const referenceDate = detail.Return_Date ?? getTodayISO()
    const overdueDays =
      detail.Due_Date ? calculateOverdueDays(detail.Due_Date, referenceDate) : 0
    const isOverdue = !detail.Return_Date && overdueDays > 0

    const list = itemsByBorrowing.get(detail.Borrowing_ID) ?? []
    list.push({
      detailId: detail.Detail_ID,
      borrowingId: detail.Borrowing_ID,
      copyId: detail.Copy_ID,
      bookId: detail.Book_ID,
      bookTitle: detail.Title,
      bookAuthor: detail.Author,
      categoryName: detail.Category_Name,
      isbn: detail.ISBN,
      copyStatus: detail.Availability_Status,
      dueDate: detail.Due_Date,
      returnDate: detail.Return_Date,
      overdueDays,
      isOverdue,
      pendingExtensionId: detail.Pending_Extension_ID,
      fineId: detail.Fine_ID,
      fineAmount: detail.Fine_Amount !== null ? Number(detail.Fine_Amount) : null,
      finePaymentStatus: detail.Payment_Status,
    })
    itemsByBorrowing.set(detail.Borrowing_ID, list)
  }

  return headers.map((header) => ({
    borrowingId: header.Borrowing_ID,
    userId: header.User_ID,
    memberName: header.Member_Name,
    memberEmail: header.Member_Email,
    memberContact: header.Member_Contact,
    adminId: header.Admin_ID,
    adminName: header.Admin_Name,
    requestDate: header.Request_Date,
    approvalDate: header.Approval_Date,
    borrowingDate: header.Borrowing_Date,
    borrowingStatus: header.Borrowing_Status,
    items: itemsByBorrowing.get(header.Borrowing_ID) ?? [],
  }))
}

export async function getMemberBorrowings(
  userId: number
): Promise<BorrowingRecord[]> {
  const [headers] = await db.execute<BorrowingHeaderRow[]>(
    `SELECT BORROWING.Borrowing_ID,
            BORROWING.User_ID,
            member_user.Full_Name AS Member_Name,
            member_user.Email AS Member_Email,
            member_user.Contact_Number AS Member_Contact,
            BORROWING.Admin_ID,
            admin_user.Full_Name AS Admin_Name,
            BORROWING.Request_Date,
            BORROWING.Approval_Date,
            BORROWING.Borrowing_Date,
            BORROWING.Borrowing_Status
       FROM BORROWING
       INNER JOIN USER AS member_user ON BORROWING.User_ID = member_user.User_ID
       LEFT JOIN USER AS admin_user ON BORROWING.Admin_ID = admin_user.User_ID
      WHERE BORROWING.User_ID = ?
      ORDER BY BORROWING.Borrowing_ID DESC`,
    [userId]
  )
  return hydrateBorrowings(headers)
}

export async function getAllBorrowings(): Promise<BorrowingRecord[]> {
  const [headers] = await db.execute<BorrowingHeaderRow[]>(
    `SELECT BORROWING.Borrowing_ID,
            BORROWING.User_ID,
            member_user.Full_Name AS Member_Name,
            member_user.Email AS Member_Email,
            member_user.Contact_Number AS Member_Contact,
            BORROWING.Admin_ID,
            admin_user.Full_Name AS Admin_Name,
            BORROWING.Request_Date,
            BORROWING.Approval_Date,
            BORROWING.Borrowing_Date,
            BORROWING.Borrowing_Status
       FROM BORROWING
       INNER JOIN USER AS member_user ON BORROWING.User_ID = member_user.User_ID
       LEFT JOIN USER AS admin_user ON BORROWING.Admin_ID = admin_user.User_ID
      ORDER BY FIELD(BORROWING.Borrowing_Status, 'Pending', 'Approved', 'Returned', 'Rejected', 'Cancelled'),
               BORROWING.Borrowing_ID DESC`
  )
  return hydrateBorrowings(headers)
}

export async function submitBorrowingTransaction(
  userId: number,
  rawCopyIds: number[]
): Promise<number> {
  const uniqueCopyIds = Array.from(new Set(rawCopyIds))

  return withTransaction(async (connection) => {
    // 1. Check Business Rules 1 & 4 inside transaction
    const eligibility = await queryEligibility(connection, userId)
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
    const [copies] = await connection.execute<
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

    const unavailableCopy = copies.find((copy) => copy.Availability_Status !== "Available")
    if (unavailableCopy) {
      throw new Error(
        `Copy #${unavailableCopy.Copy_ID} is no longer available. Please refresh the catalog.`
      )
    }

    // Prevent the same member from submitting duplicate pending requests for the same copy
    const [existingPending] = await connection.execute<
      (RowDataPacket & { Copy_ID: number })[]
    >(
      `SELECT BORROWING_DETAIL.Copy_ID
         FROM BORROWING_DETAIL
         INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
        WHERE BORROWING.User_ID = ?
          AND BORROWING.Borrowing_Status = 'Pending'
          AND BORROWING_DETAIL.Copy_ID IN (${placeholders})
        LIMIT 1`,
      [userId, ...uniqueCopyIds]
    )
    if (existingPending[0]) {
      throw new Error(
        `You already have a pending borrowing request for Copy #${existingPending[0].Copy_ID}.`
      )
    }

    // 3. Insert BORROWING header (Pending, Admin_ID = NULL)
    const [borrowingResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO BORROWING (User_ID, Admin_ID, Request_Date, Approval_Date, Borrowing_Date, Borrowing_Status)
       VALUES (?, NULL, CURDATE(), NULL, NULL, 'Pending')`,
      [userId]
    )
    const borrowingId = borrowingResult.insertId

    // 4. Insert associative BORROWING_DETAIL rows (also checked by MySQL trigger!)
    for (const copyId of uniqueCopyIds) {
      await connection.execute(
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
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute<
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

    await connection.execute(
      `UPDATE BORROWING SET Borrowing_Status = 'Cancelled' WHERE Borrowing_ID = ?`,
      [borrowingId]
    )
  })
}

export async function approveBorrowingTransaction(
  adminId: number,
  borrowingId: number
): Promise<void> {
  await withTransaction(async (connection) => {
    const [borrowingRows] = await connection.execute<
      (RowDataPacket & { User_ID: number; Borrowing_Status: BorrowingStatus })[]
    >(
      `SELECT User_ID, Borrowing_Status
         FROM BORROWING
        WHERE Borrowing_ID = ?
          FOR UPDATE`,
      [borrowingId]
    )
    const borrowing = borrowingRows[0]
    if (!borrowing) {
      throw new Error("Borrowing request not found.")
    }
    if (borrowing.Borrowing_Status !== "Pending") {
      throw new Error("Only pending requests can be approved.")
    }

    // Re-check member eligibility (Rule 4)
    const eligibility = await queryEligibility(connection, borrowing.User_ID)
    if (eligibility.isBlocked) {
      throw new Error(
        `Cannot approve: member currently has overdue books or unpaid fines (${eligibility.blockReasons.join(" ")}).`
      )
    }

    // Lock child copies and verify concurrency safety (Rules 3 & 7)
    const [detailRows] = await connection.execute<
      (RowDataPacket & {
        Detail_ID: number
        Copy_ID: number
        Availability_Status: string
      })[]
    >(
      `SELECT BORROWING_DETAIL.Detail_ID,
              BORROWING_DETAIL.Copy_ID,
              BOOK_COPY.Availability_Status
         FROM BORROWING_DETAIL
         INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
        WHERE BORROWING_DETAIL.Borrowing_ID = ?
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
      const [conflictRows] = await connection.execute<
        (RowDataPacket & { active_count: number })[]
      >(
        `SELECT COUNT(*) AS active_count
           FROM BORROWING_DETAIL
           INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
          WHERE BORROWING_DETAIL.Copy_ID = ?
            AND BORROWING.Borrowing_Status = 'Approved'
            AND BORROWING_DETAIL.Return_Date IS NULL`,
        [item.Copy_ID]
      )
      if (Number(conflictRows[0]?.active_count ?? 0) > 0) {
        throw new Error(
          `Cannot approve: Copy #${item.Copy_ID} already has an active borrowing record.`
        )
      }
    }

    // Approve borrowing header
    await connection.execute(
      `UPDATE BORROWING
          SET Admin_ID = ?,
              Approval_Date = CURDATE(),
              Borrowing_Date = CURDATE(),
              Borrowing_Status = 'Approved'
        WHERE Borrowing_ID = ?`,
      [adminId, borrowingId]
    )

    // Assign 14-day due date per copy (Rule 2) and flip copy status to Borrowed (Rule 3)
    await connection.execute(
      `UPDATE BORROWING_DETAIL
          SET Due_Date = DATE_ADD(CURDATE(), INTERVAL ? DAY)
        WHERE Borrowing_ID = ?`,
      [STANDARD_BORROWING_DAYS, borrowingId]
    )

    const copyIds = detailRows.map((detail) => detail.Copy_ID)
    const placeholders = copyIds.map(() => "?").join(",")
    await connection.execute(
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
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute<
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

    await connection.execute(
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
  return withTransaction(async (connection) => {
    const [rows] = await connection.execute<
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
      `SELECT BORROWING_DETAIL.Detail_ID,
              BORROWING_DETAIL.Borrowing_ID,
              BORROWING_DETAIL.Copy_ID,
              BORROWING_DETAIL.Due_Date,
              BORROWING_DETAIL.Return_Date,
              BORROWING.Borrowing_Status,
              BOOK.Title,
              USER.Full_Name AS Member_Name,
              USER.Email AS Member_Email
         FROM BORROWING_DETAIL
         INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
         INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
         INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
         INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
        WHERE BORROWING_DETAIL.Detail_ID = ?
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
    await connection.execute(
      `UPDATE BORROWING_DETAIL SET Return_Date = CURDATE() WHERE Detail_ID = ?`,
      [detailId]
    )

    // 2. Restore BOOK_COPY to Available
    await connection.execute(
      `UPDATE BOOK_COPY SET Availability_Status = 'Available' WHERE Copy_ID = ?`,
      [item.Copy_ID]
    )

    // 3. Reject any still-pending extension request on this returned copy
    await connection.execute(
      `UPDATE EXTENSION_REQUEST
          SET Approval_Status = 'Rejected'
        WHERE Detail_ID = ? AND Approval_Status = 'Pending'`,
      [detailId]
    )

    // 4. If returned late, create FINE record (RM 0.50/day, Rule 6)
    if (overdueDays > 0 && fineAmount > 0) {
      await connection.execute(
        `INSERT INTO FINE (Detail_ID, Fine_Amount, Fine_Date, Payment_Status)
         VALUES (?, ?, CURDATE(), 'Unpaid')
         ON DUPLICATE KEY UPDATE Fine_Amount = VALUES(Fine_Amount), Fine_Date = CURDATE()`,
        [detailId, fineAmount]
      )
    }

    // 5. If all copies in this BORROWING are now returned, mark header Returned
    const [remainingRows] = await connection.execute<
      (RowDataPacket & { unreturned_count: number })[]
    >(
      `SELECT COUNT(*) AS unreturned_count
         FROM BORROWING_DETAIL
        WHERE Borrowing_ID = ? AND Return_Date IS NULL`,
      [item.Borrowing_ID]
    )

    const borrowingCompleted = Number(remainingRows[0]?.unreturned_count ?? 0) === 0
    if (borrowingCompleted) {
      await connection.execute(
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
