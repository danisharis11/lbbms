"use server"

import { revalidatePath } from "next/cache"
import { mapDatabaseError } from "@/db/errors"
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result"
import { getSession } from "@/features/auth/session"
import {
  createExtensionRequestTransaction,
  reviewExtensionRequestTransaction,
} from "@/features/extensions/queries/extension.queries"
import {
  requestExtensionSchema,
  type RequestExtensionInput,
} from "@/features/extensions/schemas/extension.schema"

function revalidateExtensionPaths() {
  revalidatePath("/my-borrowings")
  revalidatePath("/catalog")
  revalidatePath("/admin")
  revalidatePath("/admin/borrowings")
  revalidatePath("/admin/extensions")
  revalidatePath("/admin/reports")
}

export async function requestExtensionAction(
  input: RequestExtensionInput
): Promise<ActionResult<{ extensionId: number }>> {
  const session = await getSession()
  if (!session) {
    return actionErr("Please sign in to request an extension.")
  }

  const parsed = requestExtensionSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      parsed.error.issues[0]?.message ?? "Please select a valid requested due date."
    )
  }

  try {
    const extensionId = await createExtensionRequestTransaction(
      session.userId,
      parsed.data.detailId,
      parsed.data.requestedDueDate
    )
    revalidateExtensionPaths()
    return actionOk(
      { extensionId },
      "Extension request submitted for administrator review."
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to submit extension request."))
  }
}

export async function approveExtensionAction(
  extensionId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(extensionId) || extensionId <= 0) {
    return actionErr("Invalid extension request ID.")
  }

  try {
    await reviewExtensionRequestTransaction(session.userId, extensionId, "Approved")
    revalidateExtensionPaths()
    return actionOk(
      null,
      `Extension #${extensionId} approved and item due date updated.`
    )
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to approve extension."))
  }
}

export async function rejectExtensionAction(
  extensionId: number
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session || session.role !== "Admin") {
    return actionErr("Administrator privileges are required.")
  }
  if (!Number.isInteger(extensionId) || extensionId <= 0) {
    return actionErr("Invalid extension request ID.")
  }

  try {
    await reviewExtensionRequestTransaction(session.userId, extensionId, "Rejected")
    revalidateExtensionPaths()
    return actionOk(null, `Extension #${extensionId} rejected.`)
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return actionErr(error.message)
    }
    return actionErr(mapDatabaseError(error, "Unable to reject extension."))
  }
}
