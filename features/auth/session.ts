import "server-only"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { SignJWT, jwtVerify } from "jose"
import { findUserById } from "@/features/auth/queries/auth.queries"
import type { SessionUser, UserRole } from "@/features/auth/types"

export const SESSION_COOKIE_NAME = "lbbms_session"
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7 // 7 days

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "lbbms-bit20803-group5-fallback-development-secret-key"
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(payload: {
  userId: number
  role: UserRole
}): Promise<string> {
  return new SignJWT({ userId: payload.userId, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret())
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: number; role: UserRole } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret())
    const userId = Number(payload.userId)
    const role = payload.role
    if (!Number.isInteger(userId) || (role !== "Admin" && role !== "User")) {
      return null
    }
    return { userId, role }
  } catch {
    return null
  }
}

export async function setSessionCookie(params: {
  userId: number
  role: UserRole
}): Promise<void> {
  const token = await signSessionToken(params)
  const cookieStore = await cookies()
  const headerStore = await headers()
  const isHttps =
    headerStore.get("x-forwarded-proto") === "https" ||
    process.env.COOKIE_SECURE === "true"

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE_NAME)
}

/**
 * Verifies the HTTP-only JWT cookie and fetches the fresh user row from MySQL.
 */
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null

  const verified = await verifySessionToken(token)
  if (!verified) return null

  try {
    const user = await findUserById(verified.userId)
    if (!user) return null
    return {
      userId: user.User_ID,
      fullName: user.Full_Name,
      email: user.Email,
      contactNumber: user.Contact_Number,
      role: user.User_Role,
    }
  } catch {
    return null
  }
}

export async function requireUser(): Promise<SessionUser> {
  const session = await getSession()
  if (!session) {
    redirect("/login")
  }
  return session
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await getSession()
  if (!session) {
    redirect("/login")
  }
  if (session.role !== "Admin") {
    redirect("/catalog")
  }
  return session
}
