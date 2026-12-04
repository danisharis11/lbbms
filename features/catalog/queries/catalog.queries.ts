import "server-only"
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise"
import { db, withTransaction } from "@/db/db"
import type {
  BookCopyItem,
  CatalogBookItem,
  CategoryItem,
  CopyAvailability,
} from "@/features/catalog/types"

interface CategoryRow extends RowDataPacket {
  Category_ID: number
  Category_Name: string
  Book_Count: number
}

interface BookRow extends RowDataPacket {
  Book_ID: number
  Category_ID: number
  Category_Name: string
  Title: string
  Author: string
  Publisher: string
  ISBN: string
}

interface CopyRow extends RowDataPacket {
  Copy_ID: number
  Book_ID: number
  Availability_Status: CopyAvailability
}

export async function getCategoriesWithCounts(): Promise<CategoryItem[]> {
  const [rows] = await db.execute<CategoryRow[]>(
    `SELECT CATEGORY.Category_ID,
            CATEGORY.Category_Name,
            COUNT(BOOK.Book_ID) AS Book_Count
       FROM CATEGORY
       LEFT JOIN BOOK ON BOOK.Category_ID = CATEGORY.Category_ID
      GROUP BY CATEGORY.Category_ID, CATEGORY.Category_Name
      ORDER BY CATEGORY.Category_Name ASC`
  )
  return rows.map((row) => ({
    categoryId: row.Category_ID,
    categoryName: row.Category_Name,
    bookCount: Number(row.Book_Count ?? 0),
  }))
}

export async function getCatalogBooks(filters?: {
  query?: string
  categoryId?: number
  availability?: "all" | "available" | "borrowed"
}): Promise<CatalogBookItem[]> {
  const conditions: string[] = []
  const params: (string | number)[] = []

  if (filters?.query && filters.query.trim().length > 0) {
    const like = `%${filters.query.trim()}%`
    conditions.push(
      "(BOOK.Title LIKE ? OR BOOK.Author LIKE ? OR BOOK.ISBN LIKE ? OR BOOK.Publisher LIKE ?)"
    )
    params.push(like, like, like, like)
  }

  if (filters?.categoryId && filters.categoryId > 0) {
    conditions.push("BOOK.Category_ID = ?")
    params.push(filters.categoryId)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  const [books] = await db.execute<BookRow[]>(
    `SELECT BOOK.Book_ID,
            BOOK.Category_ID,
            CATEGORY.Category_Name,
            BOOK.Title,
            BOOK.Author,
            BOOK.Publisher,
            BOOK.ISBN
       FROM BOOK
      INNER JOIN CATEGORY ON BOOK.Category_ID = CATEGORY.Category_ID
       ${whereClause}
      ORDER BY BOOK.Title ASC`,
    params
  )

  if (books.length === 0) return []

  const [copies] = await db.execute<CopyRow[]>(
    `SELECT Copy_ID, Book_ID, Availability_Status
       FROM BOOK_COPY
      ORDER BY Copy_ID ASC`
  )

  const copiesByBook = new Map<number, BookCopyItem[]>()
  for (const copy of copies) {
    const list = copiesByBook.get(copy.Book_ID) ?? []
    list.push({
      copyId: copy.Copy_ID,
      bookId: copy.Book_ID,
      availabilityStatus: copy.Availability_Status,
    })
    copiesByBook.set(copy.Book_ID, list)
  }

  let items: CatalogBookItem[] = books.map((book) => {
    const bookCopies = copiesByBook.get(book.Book_ID) ?? []
    const availableCopies = bookCopies.filter(
      (copy) => copy.availabilityStatus === "Available"
    ).length
    return {
      bookId: book.Book_ID,
      categoryId: book.Category_ID,
      categoryName: book.Category_Name,
      title: book.Title,
      author: book.Author,
      publisher: book.Publisher,
      isbn: book.ISBN,
      totalCopies: bookCopies.length,
      availableCopies,
      copies: bookCopies,
    }
  })

  if (filters?.availability === "available") {
    items = items.filter((item) => item.availableCopies > 0)
  } else if (filters?.availability === "borrowed") {
    items = items.filter((item) => item.availableCopies === 0)
  }

  return items
}

export async function createCategoryRecord(categoryName: string): Promise<number> {
  const [insertResult] = await db.execute<ResultSetHeader>(
    `INSERT INTO CATEGORY (Category_Name) VALUES (?)`,
    [categoryName]
  )
  return insertResult.insertId
}

export async function updateCategoryRecord(
  categoryId: number,
  categoryName: string
): Promise<void> {
  await db.execute(
    `UPDATE CATEGORY SET Category_Name = ? WHERE Category_ID = ?`,
    [categoryName, categoryId]
  )
}

export async function deleteCategoryRecord(categoryId: number): Promise<void> {
  await db.execute(`DELETE FROM CATEGORY WHERE Category_ID = ?`, [categoryId])
}

export async function createBookWithCopies(params: {
  categoryId: number
  title: string
  author: string
  publisher: string
  isbn: string
  initialCopies: number
}): Promise<number> {
  return withTransaction(async (connection) => {
    const [bookInsertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO BOOK (Category_ID, Title, Author, Publisher, ISBN)
       VALUES (?, ?, ?, ?, ?)`,
      [params.categoryId, params.title, params.author, params.publisher, params.isbn]
    )
    const bookId = bookInsertResult.insertId

    for (let copyIndex = 0; copyIndex < params.initialCopies; copyIndex++) {
      await connection.execute(
        `INSERT INTO BOOK_COPY (Book_ID, Availability_Status) VALUES (?, 'Available')`,
        [bookId]
      )
    }
    return bookId
  })
}

export async function updateBookRecord(params: {
  bookId: number
  categoryId: number
  title: string
  author: string
  publisher: string
  isbn: string
}): Promise<void> {
  await db.execute(
    `UPDATE BOOK
        SET Category_ID = ?, Title = ?, Author = ?, Publisher = ?, ISBN = ?
      WHERE Book_ID = ?`,
    [
      params.categoryId,
      params.title,
      params.author,
      params.publisher,
      params.isbn,
      params.bookId,
    ]
  )
}

export async function deleteBookRecord(bookId: number): Promise<void> {
  await withTransaction(async (connection) => {
    // Delete child copies first (will fail with FK 1451 if any copy has borrowing history)
    await connection.execute(`DELETE FROM BOOK_COPY WHERE Book_ID = ?`, [bookId])
    await connection.execute(`DELETE FROM BOOK WHERE Book_ID = ?`, [bookId])
  })
}

export async function addCopiesToBook(bookId: number, count: number): Promise<void> {
  await withTransaction(async (connection) => {
    for (let copyIndex = 0; copyIndex < count; copyIndex++) {
      await connection.execute(
        `INSERT INTO BOOK_COPY (Book_ID, Availability_Status) VALUES (?, 'Available')`,
        [bookId]
      )
    }
  })
}

export async function deleteCopyRecord(copyId: number): Promise<void> {
  const [rows] = await db.execute<CopyRow[]>(
    `SELECT Copy_ID, Book_ID, Availability_Status FROM BOOK_COPY WHERE Copy_ID = ?`,
    [copyId]
  )
  const copy = rows[0]
  if (!copy) {
    throw new Error("Copy not found.")
  }
  if (copy.Availability_Status === "Borrowed") {
    throw new Error("Cannot delete a physical copy that is currently borrowed.")
  }
  await db.execute(`DELETE FROM BOOK_COPY WHERE Copy_ID = ?`, [copyId])
}
