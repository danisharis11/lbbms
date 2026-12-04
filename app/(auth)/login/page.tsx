import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/session"
import { LoginForm } from "@/features/auth/components/login-form"

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>
}

function sanitizeNextPath(raw: string | undefined): string | undefined {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return undefined
  return raw
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession()
  if (session) {
    redirect(session.role === "Admin" ? "/admin" : "/catalog")
  }
  const { next } = await searchParams
  return <LoginForm nextPath={sanitizeNextPath(next)} />
}
