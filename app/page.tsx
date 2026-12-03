import Link from "next/link"
import { redirect } from "next/navigation"
import {
  BooksIcon,
  SignInIcon,
  UserPlusIcon,
  ShieldCheckIcon,
  ClockCountdownIcon,
  CheckCircleIcon,
} from "@phosphor-icons/react/dist/ssr"
import { getSession } from "@/features/auth/dal/session"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ThemeToggle } from "@/components/shared/theme-toggle"

export default async function HomePage() {
  const session = await getSession()
  if (session) {
    redirect(session.role === "Admin" ? "/admin" : "/catalog")
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <BooksIcon className="size-4" weight="bold" />
            </div>
            <span className="text-sm font-bold tracking-tight">LBBMS</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" render={<Link href="/login" />}>
              Sign In
            </Button>
            <Button size="sm" render={<Link href="/register" />}>
              Register
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            BIT20803 Database System · Semester I 2026/2027 · Group 5
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Library Book Borrowing Management System
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Search the centralized book catalog, inspect real-time physical copy
            availability, request up to 3 books per member, manage 14-day loan
            periods and extensions, and automate overdue fine notifications.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button size="lg" render={<Link href="/login" />}>
              <SignInIcon className="size-4" />
              Sign In to Portal
            </Button>
            <Button size="lg" variant="outline" render={<Link href="/register" />}>
              <UserPlusIcon className="size-4" />
              Register as Member
            </Button>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="space-y-2 pt-4">
              <CheckCircleIcon className="size-5 text-primary" weight="duotone" />
              <h2 className="text-sm font-semibold">Real-Time Copy Availability</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Track individual physical book copies across categories with strict
                single-active-loan enforcement.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 pt-4">
              <ClockCountdownIcon className="size-5 text-primary" weight="duotone" />
              <h2 className="text-sm font-semibold">14-Day Loans &amp; Extensions</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Submit borrowing requests, cancel pending applications, request
                extensions before due dates, and calculate RM 0.50/day overdue fines.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 pt-4">
              <ShieldCheckIcon className="size-5 text-primary" weight="duotone" />
              <h2 className="text-sm font-semibold">Role-Based Admin Operations</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Dedicated librarian dashboard for catalog CRUD, atomic borrowing
                approvals, returns, counter fine settlements, and summary reports.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="border-t bg-card py-4 text-center text-[11px] text-muted-foreground">
        Library Book Borrowing Management System · Relational MySQL + Next.js App Router
      </footer>
    </div>
  )
}
