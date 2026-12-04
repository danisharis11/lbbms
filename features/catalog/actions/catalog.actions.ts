"use server"

import { revalidatePath } from "next/cache"
import { mapDatabaseError } from "@/db/errors"
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result"
import { getSession } from "@/features/auth/session"
import {
  addCopiesToBook,
  createBookWithCopies,
  createCategoryRecord,
  deleteBookRecord,
  deleteCategoryRecord,
  deleteCopyRecord,
  updateBookRecord,
  updateCategoryRecord,
} from "@/features/catalog/queries/catalog.queries"
import {
  addCopiesSchema,
  categorySchema,
  createBookSchema,
  updateBookSchema,
  type AddCopiesInput,
  type CategoryInput,
  type CreateBookInput,
  type UpdateBookInput,
} from "@/features/catalog/schemas/catalog.schema"

async function ensureAdminSession() {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return null
  }
  return session
}

function revalidateCatalogPaths() {
  revalidatePath("/admin")
  revalidatePath("/admin/books")
  revalidatePath("/admin/reports")
  revalidatePath("/catalog")
}

export async function createCategoryAction(
  input: CategoryInput
): Promise<ActionResult<{ categoryId: number }>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) {
    return actionErr("Invalid category name.", parsed.error.flatten().fieldErrors)
  }
  try {
    const categoryId = await createCategoryRecord(parsed.data.categoryName)
    revalidateCatalogPaths()
    return actionOk({ categoryId }, `Category "${parsed.data.categoryName}" added.`)
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to add category."))
  }
}

export async function updateCategoryAction(
  categoryId: number,
  input: CategoryInput
): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return actionErr("Invalid category ID.")
  }
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) {
    return actionErr("Invalid category name.", parsed.error.flatten().fieldErrors)
  }
  try {
    await updateCategoryRecord(categoryId, parsed.data.categoryName)
    revalidateCatalogPaths()
    return actionOk(null, "Category updated successfully.")
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to update category."))
  }
}

export async function deleteCategoryAction(
  categoryId: number
): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return actionErr("Invalid category ID.")
  }
  try {
    await deleteCategoryRecord(categoryId)
    revalidateCatalogPaths()
    return actionOk(null, "Category deleted.")
  } catch (error) {
    return actionErr(
      mapDatabaseError(
        error,
        "Cannot delete category while books are still assigned to it."
      )
    )
  }
}

export async function createBookAction(
  input: CreateBookInput
): Promise<ActionResult<{ bookId: number }>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  const parsed = createBookSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please check the book fields.",
      parsed.error.flatten().fieldErrors
    )
  }
  try {
    const bookId = await createBookWithCopies(parsed.data)
    revalidateCatalogPaths()
    return actionOk(
      { bookId },
      `Book "${parsed.data.title}" added with ${parsed.data.initialCopies} copy(s).`
    )
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to add book."))
  }
}

export async function updateBookAction(
  input: UpdateBookInput
): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  const parsed = updateBookSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please check the book fields.",
      parsed.error.flatten().fieldErrors
    )
  }
  try {
    await updateBookRecord(parsed.data)
    revalidateCatalogPaths()
    return actionOk(null, `Book "${parsed.data.title}" updated.`)
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to update book."))
  }
}

export async function deleteBookAction(bookId: number): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(bookId) || bookId <= 0) {
    return actionErr("Invalid book ID.")
  }
  try {
    await deleteBookRecord(bookId)
    revalidateCatalogPaths()
    return actionOk(null, "Book record deleted.")
  } catch (error) {
    return actionErr(
      mapDatabaseError(
        error,
        "Cannot delete this book because its copies are linked to borrowing records."
      )
    )
  }
}

export async function addCopiesAction(
  input: AddCopiesInput
): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  const parsed = addCopiesSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr("Invalid copy count.", parsed.error.flatten().fieldErrors)
  }
  try {
    await addCopiesToBook(parsed.data.bookId, parsed.data.count)
    revalidateCatalogPaths()
    return actionOk(null, `Added ${parsed.data.count} physical copy(s).`)
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to add book copies."))
  }
}

export async function deleteCopyAction(copyId: number): Promise<ActionResult<null>> {
  if (!(await ensureAdminSession())) {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(copyId) || copyId <= 0) {
    return actionErr("Invalid copy ID.")
  }
  try {
    await deleteCopyRecord(copyId)
    revalidateCatalogPaths()
    return actionOk(null, `Copy #${copyId} removed.`)
  } catch (error) {
    if (error instanceof Error && error.message.includes("currently borrowed")) {
      return actionErr(error.message)
    }
    return actionErr(
      mapDatabaseError(
        error,
        "Cannot delete this copy because it is referenced in borrowing history."
      )
    )
  }
}
