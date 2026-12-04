"use server"

import { revalidatePath } from "next/cache"
import { mapDatabaseError } from "@/db/errors"
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result"
import { formatRM } from "@/lib/format"
import { sendFineNotificationEmail } from "@/lib/email"
import { getSession } from "@/features/auth/session"
import {
  approveBorrowingTransaction,
  cancelPendingBorrowingTransaction,
  rejectBorrowingTransaction,
  returnBookCopyTransaction,
  submitBorrowingTransaction,
} from "@/features/borrowing/queries/borrowing.queries"
import {
  submitBorrowingSchema,
  type SubmitBorrowingInput,
} from "@/features/borrowing/schemas/borrowing.schema"

function revalidateBorrowingPaths() {
  revalidatePath("/catalog")
  revalidatePath("/my-borrowings")
  revalidatePath("/admin")
  revalidatePath("/admin/books")
  revalidatePath("/admin/borrowings")
  revalidatePath("/admin/extensions")
  revalidatePath("/admin/fines")
  revalidatePath("/admin/reports")
}

export async function submitBorrowingRequestAction(
  input: SubmitBorrowingInput
): Promise<ActionResult<{ borrowingId: number }>> {
  const session = await getSession()
  if (!session) {
    return actionErr("Please sign in to submit a borrowing request.")
  }

  const parsed = submitBorrowingSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      parsed.error.issues[0]?.message ?? "Please select between 1 and 3 book copies."
    )
  }

  try {
    const borrowingId = await submitBorrowingTransaction(
      session.userId,
      parsed.data.copyIds
    )
    revalidateBorrowingPaths()
    return actionOk(
      { borrowingId },
      `Borrowing request #${borrowingId} submitted (${parsed.data.copyIds.length} copy(s)) and awaiting admin approval.`
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to submit borrowing request."))
  }
}

export async function cancelBorrowingRequestAction(
  borrowingId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session) {
    return actionErr("Please sign in first.")
  }
  if (!Number.isInteger(borrowingId) || borrowingId <= 0) {
    return actionErr("Invalid borrowing request ID.")
  }

  try {
    await cancelPendingBorrowingTransaction(session.userId, borrowingId)
    revalidateBorrowingPaths()
    return actionOk(null, `Borrowing request #${borrowingId} has been cancelled.`)
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to cancel borrowing request."))
  }
}

export async function approveBorrowingAction(
  borrowingId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(borrowingId) || borrowingId <= 0) {
    return actionErr("Invalid borrowing request ID.")
  }

  try {
    await approveBorrowingTransaction(session.userId, borrowingId)
    revalidateBorrowingPaths()
    return actionOk(
      null,
      `Request #${borrowingId} approved. 14-day due date set and copies marked as Borrowed.`
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to approve borrowing request."))
  }
}

export async function rejectBorrowingAction(
  borrowingId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(borrowingId) || borrowingId <= 0) {
    return actionErr("Invalid borrowing request ID.")
  }

  try {
    await rejectBorrowingTransaction(session.userId, borrowingId)
    revalidateBorrowingPaths()
    return actionOk(null, `Request #${borrowingId} has been rejected.`)
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to reject borrowing request."))
  }
}

export async function returnBookCopyAction(detailId: number): Promise<
  ActionResult<{
    fineAmount: number
    overdueDays: number
    emailPreviewUrl?: string
  }>
> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(detailId) || detailId <= 0) {
    return actionErr("Invalid borrowing detail ID.")
  }

  try {
    const result = await returnBookCopyTransaction(detailId)
    let emailPreviewUrl: string | undefined
    let message = `Copy #${result.copyId} ("${result.bookTitle}") returned on time and marked Available.`

    if (result.overdueDays > 0 && result.fineAmount > 0) {
      const emailResult = await sendFineNotificationEmail({
        toEmail: result.memberEmail,
        memberName: result.memberName,
        bookTitle: result.bookTitle,
        copyId: result.copyId,
        dueDate: result.dueDate,
        returnDate: result.returnDate,
        overdueDays: result.overdueDays,
        fineAmount: result.fineAmount,
      })
      emailPreviewUrl = emailResult.previewUrl
      message = `Copy #${result.copyId} returned ${result.overdueDays} day(s) late. Fine of ${formatRM(result.fineAmount)} recorded. ${emailResult.summary}`
    }

    revalidateBorrowingPaths()
    return actionOk(
      {
        fineAmount: result.fineAmount,
        overdueDays: result.overdueDays,
        emailPreviewUrl,
      },
      message
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to process book return."))
  }
}
