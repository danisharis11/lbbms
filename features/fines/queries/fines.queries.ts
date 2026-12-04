import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise"
import { db, withTransaction } from "@/db/db"
import { calculateFineAmount, calculateOverdueDays } from "@/lib/format"
import type {
  ActiveOverdueLoanItem,
  FinePaymentStatus,
  FineRecord,
} from "@/features/fines/types"

interface FineRow extends RowDataPacket {
  Fine_ID: number
  Detail_ID: number
  Borrowing_ID: number
  Copy_ID: number
  Title: string
  ISBN: string
  User_ID: number
  Full_Name: string
  Email: string
  Contact_Number: string
  Due_Date: string | null
  Return_Date: string | null
  Fine_Amount: number
  Fine_Date: string
  Payment_Status: FinePaymentStatus
}

interface OverdueActiveRow extends RowDataPacket {
  Detail_ID: number
  Borrowing_ID: number
  Copy_ID: number
  Title: string
  ISBN: string
  User_ID: number
  Full_Name: string
  Email: string
  Contact_Number: string
  Borrowing_Date: string | null
  Due_Date: string
}

function mapFineRow(r: FineRow): FineRecord {
  const overdueDays = calculateOverdueDays(r.Due_Date, r.Return_Date ?? r.Fine_Date)
  return {
    fineId: r.Fine_ID,
    detailId: r.Detail_ID,
    borrowingId: r.Borrowing_ID,
    copyId: r.Copy_ID,
    bookTitle: r.Title,
    isbn: r.ISBN,
    userId: r.User_ID,
    memberName: r.Full_Name,
    memberEmail: r.Email,
    memberContact: r.Contact_Number,
    dueDate: r.Due_Date,
    returnDate: r.Return_Date,
    overdueDays,
    fineAmount: Number(r.Fine_Amount),
    fineDate: r.Fine_Date,
    paymentStatus: r.Payment_Status,
  }
}

export async function getAllFines(): Promise<FineRecord[]> {
  const [rows] = await db.execute<FineRow[]>(
    `SELECT FINE.Fine_ID,
            FINE.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            USER.Full_Name,
            USER.Email,
            USER.Contact_Number,
            BORROWING_DETAIL.Due_Date,
            BORROWING_DETAIL.Return_Date,
            FINE.Fine_Amount,
            FINE.Fine_Date,
            FINE.Payment_Status
       FROM FINE
       INNER JOIN BORROWING_DETAIL ON FINE.Detail_ID = BORROWING_DETAIL.Detail_ID
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
      ORDER BY FIELD(FINE.Payment_Status, 'Unpaid', 'Paid'), FINE.Fine_ID DESC`
  )
  return rows.map(mapFineRow)
}

export async function getFineById(fineId: number): Promise<FineRecord | null> {
  const [rows] = await db.execute<FineRow[]>(
    `SELECT FINE.Fine_ID,
            FINE.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            USER.Full_Name,
            USER.Email,
            USER.Contact_Number,
            BORROWING_DETAIL.Due_Date,
            BORROWING_DETAIL.Return_Date,
            FINE.Fine_Amount,
            FINE.Fine_Date,
            FINE.Payment_Status
       FROM FINE
       INNER JOIN BORROWING_DETAIL ON FINE.Detail_ID = BORROWING_DETAIL.Detail_ID
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
      WHERE FINE.Fine_ID = ?
      LIMIT 1`,
    [fineId]
  )
  return rows[0] ? mapFineRow(rows[0]) : null
}

export async function getActiveOverdueLoans(): Promise<ActiveOverdueLoanItem[]> {
  const [rows] = await db.execute<OverdueActiveRow[]>(
    `SELECT BORROWING_DETAIL.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            USER.Full_Name,
            USER.Email,
            USER.Contact_Number,
            BORROWING.Borrowing_Date,
            BORROWING_DETAIL.Due_Date
       FROM BORROWING_DETAIL
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
      WHERE BORROWING.Borrowing_Status = 'Approved'
        AND BORROWING_DETAIL.Return_Date IS NULL
        AND BORROWING_DETAIL.Due_Date IS NOT NULL
        AND BORROWING_DETAIL.Due_Date < CURDATE()
      ORDER BY BORROWING_DETAIL.Due_Date ASC`
  )

  return rows.map((r) => {
    const overdueDays = calculateOverdueDays(r.Due_Date)
    return {
      detailId: r.Detail_ID,
      borrowingId: r.Borrowing_ID,
      copyId: r.Copy_ID,
      bookTitle: r.Title,
      isbn: r.ISBN,
      userId: r.User_ID,
      memberName: r.Full_Name,
      memberEmail: r.Email,
      memberContact: r.Contact_Number,
      borrowingDate: r.Borrowing_Date,
      dueDate: r.Due_Date,
      overdueDays,
      estimatedFine: calculateFineAmount(overdueDays),
    }
  })
}

export async function getActiveOverdueLoanByDetailId(
  detailId: number
): Promise<ActiveOverdueLoanItem | null> {
  const [rows] = await db.execute<OverdueActiveRow[]>(
    `SELECT BORROWING_DETAIL.Detail_ID,
            BORROWING_DETAIL.Borrowing_ID,
            BORROWING_DETAIL.Copy_ID,
            BOOK.Title,
            BOOK.ISBN,
            BORROWING.User_ID,
            USER.Full_Name,
            USER.Email,
            USER.Contact_Number,
            BORROWING.Borrowing_Date,
            BORROWING_DETAIL.Due_Date
       FROM BORROWING_DETAIL
       INNER JOIN BORROWING ON BORROWING_DETAIL.Borrowing_ID = BORROWING.Borrowing_ID
       INNER JOIN BOOK_COPY ON BORROWING_DETAIL.Copy_ID = BOOK_COPY.Copy_ID
       INNER JOIN BOOK ON BOOK_COPY.Book_ID = BOOK.Book_ID
       INNER JOIN USER ON BORROWING.User_ID = USER.User_ID
      WHERE BORROWING_DETAIL.Detail_ID = ?
        AND BORROWING.Borrowing_Status = 'Approved'
        AND BORROWING_DETAIL.Return_Date IS NULL
        AND BORROWING_DETAIL.Due_Date IS NOT NULL
        AND BORROWING_DETAIL.Due_Date < CURDATE()
      LIMIT 1`,
    [detailId]
  )
  const r = rows[0]
  if (!r) return null
  const overdueDays = calculateOverdueDays(r.Due_Date)
  return {
    detailId: r.Detail_ID,
    borrowingId: r.Borrowing_ID,
    copyId: r.Copy_ID,
    bookTitle: r.Title,
    isbn: r.ISBN,
    userId: r.User_ID,
    memberName: r.Full_Name,
    memberEmail: r.Email,
    memberContact: r.Contact_Number,
    borrowingDate: r.Borrowing_Date,
    dueDate: r.Due_Date,
    overdueDays,
    estimatedFine: calculateFineAmount(overdueDays),
  }
}

/**
 * Counter payment settlement recorded by Administrator.
 * Per Proposal Section 1.7, there is NO online payment gateway.
 */
export async function settleFinePaymentTransaction(fineId: number): Promise<void> {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute<
      (RowDataPacket & { Fine_ID: number; Payment_Status: FinePaymentStatus })[]
    >(
      `SELECT Fine_ID, Payment_Status
         FROM FINE
        WHERE Fine_ID = ?
          FOR UPDATE`,
      [fineId]
    )

    const fine = rows[0]
    if (!fine) {
      throw new Error("Fine record not found.")
    }
    if (fine.Payment_Status === "Paid") {
      throw new Error("This fine has already been marked as Paid.")
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `UPDATE FINE
          SET Payment_Status = 'Paid'
        WHERE Fine_ID = ?`,
      [fineId]
    )

    if (res.affectedRows === 0) {
      throw new Error("Unable to update fine payment status.")
    }
  })
}
