import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/dal/session"
import { RegisterForm } from "@/features/auth/components/register-form"

export default async function RegisterPage() {
  const session = await getSession()
  if (session) {
    redirect(session.role === "Admin" ? "/admin" : "/catalog")
  }
  return <RegisterForm />
}
