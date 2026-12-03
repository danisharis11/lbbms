import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/dal/session"
import { LoginForm } from "@/features/auth/components/login-form"

export default async function LoginPage() {
  const session = await getSession()
  if (session) {
    redirect(session.role === "Admin" ? "/admin" : "/catalog")
  }
  return <LoginForm />
}
