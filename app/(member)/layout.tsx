import { requireUser } from "@/features/auth/session"
import { MemberNavbar } from "@/components/layout/member-navbar"

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireUser()

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MemberNavbar user={user} />
      <main className="mx-auto min-w-0 w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  )
}
