import { NextResponse, type NextRequest } from "next/server"

const SESSION_COOKIE_NAME = "lbbms_session"

const PROTECTED_PREFIXES = ["/catalog", "/my-borrowings", "/profile", "/admin"]

/**
 * Next.js 16 Proxy boundary — optimistic cookie presence redirects ONLY.
 * Real JWT signature verification and Role-Based Access Control (RBAC)
 * are enforced in server layouts, database queries, and every Server Action.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value)

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("next", pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
