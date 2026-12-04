"use server"

import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { mapDatabaseError } from "@/db/errors"
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result"
import {
  createUserAccount,
  findUserByEmail,
  findUserById,
  updateUserPasswordHash,
  updateUserProfileRecord,
} from "@/features/auth/queries/auth.queries"
import {
  clearSessionCookie,
  getSession,
  setSessionCookie,
} from "@/features/auth/session"
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
} from "@/features/auth/schemas/auth.schema"

export async function loginAction(
  input: LoginInput
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please check your email and password.",
      parsed.error.flatten().fieldErrors
    )
  }

  try {
    const user = await findUserByEmail(parsed.data.email)
    if (!user) {
      return actionErr("Invalid email address or password.")
    }

    const passwordValid = await bcrypt.compare(parsed.data.password, user.Password)
    if (!passwordValid) {
      return actionErr("Invalid email address or password.")
    }

    await setSessionCookie({ userId: user.User_ID, role: user.User_Role })
    const redirectTo = user.User_Role === "Admin" ? "/admin" : "/catalog"

    return actionOk({ redirectTo }, `Welcome back, ${user.Full_Name}.`)
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to sign in right now."))
  }
}

export async function registerAction(
  input: RegisterInput
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please fix the highlighted registration fields.",
      parsed.error.flatten().fieldErrors
    )
  }

  try {
    const hashedPassword = await bcrypt.hash(parsed.data.password, 10)
    const userId = await createUserAccount({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      hashedPassword,
      contactNumber: parsed.data.contactNumber,
      role: "User",
    })

    await setSessionCookie({ userId, role: "User" })
    return actionOk(
      { redirectTo: "/catalog" },
      "Account registered successfully. Welcome to LBBMS!"
    )
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to register account."))
  }
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie()
  redirect("/login")
}

export async function updateProfileAction(
  input: UpdateProfileInput
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session) {
    return actionErr("Please sign in to update your profile.")
  }

  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please check your profile details.",
      parsed.error.flatten().fieldErrors
    )
  }

  try {
    await updateUserProfileRecord(session.userId, parsed.data)
    revalidatePath("/profile")
    revalidatePath("/catalog")
    revalidatePath("/my-borrowings")
    revalidatePath("/admin")
    revalidatePath("/admin/borrowings")
    revalidatePath("/admin/extensions")
    revalidatePath("/admin/fines")
    revalidatePath("/admin/reports")
    return actionOk(null, "Profile updated successfully.")
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to update profile."))
  }
}

export async function changePasswordAction(
  input: ChangePasswordInput
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session) {
    return actionErr("Please sign in to change your password.")
  }

  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) {
    return actionErr(
      "Please check your password fields.",
      parsed.error.flatten().fieldErrors
    )
  }

  try {
    const user = await findUserById(session.userId)
    if (!user) {
      return actionErr("Account not found.")
    }

    const matches = await bcrypt.compare(parsed.data.currentPassword, user.Password)
    if (!matches) {
      return actionErr("Current password is incorrect.", {
        currentPassword: ["Current password is incorrect."],
      })
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 10)
    await updateUserPasswordHash(session.userId, newHash)
    return actionOk(null, "Password changed successfully.")
  } catch (error) {
    return actionErr(mapDatabaseError(error, "Unable to update password."))
  }
}
