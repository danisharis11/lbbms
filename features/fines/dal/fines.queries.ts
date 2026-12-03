import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2"
import { db, withTransaction } from "@/dal/db"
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
    `SELECT f.Fine_ID,
            f.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name,
            u.Email,
            u.Contact_Number,
            bd.Due_Date,
            bd.Return_Date,
            f.Fine_Amount,
            f.Fine_Date,
            f.Payment_Status
       FROM FINE f
       INNER JOIN BORROWING_DETAIL bd ON f.Detail_ID = bd.Detail_ID
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
      ORDER BY FIELD(f.Payment_Status, 'Unpaid', 'Paid'), f.Fine_ID DESC`
  )
  return rows.map(mapFineRow)
}

export async function getFineById(fineId: number): Promise<FineRecord | null> {
  const [rows] = await db.execute<FineRow[]>(
    `SELECT f.Fine_ID,
            f.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name,
            u.Email,
            u.Contact_Number,
            bd.Due_Date,
            bd.Return_Date,
            f.Fine_Amount,
            f.Fine_Date,
            f.Payment_Status
       FROM FINE f
       INNER JOIN BORROWING_DETAIL bd ON f.Detail_ID = bd.Detail_ID
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
      WHERE f.Fine_ID = ?
      LIMIT 1`,
    [fineId]
  )
  return rows[0] ? mapFineRow(rows[0]) : null
}

export async function getActiveOverdueLoans(): Promise<ActiveOverdueLoanItem[]> {
  const [rows] = await db.execute<OverdueActiveRow[]>(
    `SELECT bd.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name,
            u.Email,
            u.Contact_Number,
            b.Borrowing_Date,
            bd.Due_Date
       FROM BORROWING_DETAIL bd
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
      WHERE b.Borrowing_Status = 'Approved'
        AND bd.Return_Date IS NULL
        AND bd.Due_Date IS NOT NULL
        AND bd.Due_Date < CURDATE()
      ORDER BY bd.Due_Date ASC`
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
    `SELECT bd.Detail_ID,
            bd.Borrowing_ID,
            bd.Copy_ID,
            bk.Title,
            bk.ISBN,
            b.User_ID,
            u.Full_Name,
            u.Email,
            u.Contact_Number,
            b.Borrowing_Date,
            bd.Due_Date
       FROM BORROWING_DETAIL bd
       INNER JOIN BORROWING b ON bd.Borrowing_ID = b.Borrowing_ID
       INNER JOIN BOOK_COPY bc ON bd.Copy_ID = bc.Copy_ID
       INNER JOIN BOOK bk ON bc.Book_ID = bk.Book_ID
       INNER JOIN \`USER\` u ON b.User_ID = u.User_ID
      WHERE bd.Detail_ID = ?
        AND b.Borrowing_Status = 'Approved'
        AND bd.Return_Date IS NULL
        AND bd.Due_Date IS NOT NULL
        AND bd.Due_Date < CURDATE()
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
