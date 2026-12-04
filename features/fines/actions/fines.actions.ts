"use server"

import { revalidatePath } from "next/cache"
import { mapDatabaseError } from "@/db/errors"
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result"
import { sendFineNotificationEmail } from "@/lib/email"
import { getSession } from "@/features/auth/session"
import {
  getActiveOverdueLoanByDetailId,
  getFineById,
  settleFinePaymentTransaction,
} from "@/features/fines/queries/fines.queries"

function revalidateFinePaths() {
  revalidatePath("/admin")
  revalidatePath("/admin/fines")
  revalidatePath("/admin/reports")
  revalidatePath("/admin/borrowings")
  revalidatePath("/my-borrowings")
  revalidatePath("/catalog")
}

export async function settleFinePaymentAction(
  fineId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(fineId) || fineId <= 0) {
    return actionErr("Invalid fine ID.")
  }

  try {
    await settleFinePaymentTransaction(fineId)
    revalidateFinePaths()
    return actionOk(
      null,
      `Fine #F-${fineId} recorded as Paid (counter settlement).`
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to settle fine payment."))
  }
}

export async function sendFineNoticeAction(
  fineId: number
): Promise<ActionResult<{ mode: string; previewUrl?: string }>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(fineId) || fineId <= 0) {
    return actionErr("Invalid fine ID.")
  }

  try {
    const fine = await getFineById(fineId)
    if (!fine) {
      return actionErr("Fine record not found.")
    }

    const emailResult = await sendFineNotificationEmail({
      toEmail: fine.memberEmail,
      memberName: fine.memberName,
      bookTitle: fine.bookTitle,
      copyId: fine.copyId,
      dueDate: fine.dueDate ?? fine.fineDate,
      returnDate: fine.returnDate,
      overdueDays: Math.max(1, fine.overdueDays),
      fineAmount: fine.fineAmount,
    })

    return actionOk(
      { mode: emailResult.mode, previewUrl: emailResult.previewUrl },
      emailResult.summary
    )
  } catch (error) {
    return actionErr(
      error instanceof Error ? error.message : "Unable to send fine notice email."
    )
  }
}

export async function sendOverdueReminderAction(
  detailId: number
): Promise<ActionResult<{ mode: string; previewUrl?: string }>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(detailId) || detailId <= 0) {
    return actionErr("Invalid borrowing detail ID.")
  }

  try {
    const overdue = await getActiveOverdueLoanByDetailId(detailId)
    if (!overdue) {
      return actionErr("Overdue active loan record not found.")
    }

    const emailResult = await sendFineNotificationEmail({
      toEmail: overdue.memberEmail,
      memberName: overdue.memberName,
      bookTitle: overdue.bookTitle,
      copyId: overdue.copyId,
      dueDate: overdue.dueDate,
      returnDate: null,
      overdueDays: overdue.overdueDays,
      fineAmount: overdue.estimatedFine,
    })

    return actionOk(
      { mode: emailResult.mode, previewUrl: emailResult.previewUrl },
      emailResult.summary
    )
  } catch (error) {
    return actionErr(
      error instanceof Error ? error.message : "Unable to send overdue reminder email."
    )
  }
}
