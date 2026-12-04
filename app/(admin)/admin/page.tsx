import Link from "next/link"
import {
  ArrowRightIcon,
  BooksIcon,
  CalendarPlusIcon,
  ClipboardTextIcon,
  CurrencyCircleDollarIcon,
  UsersIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react/dist/ssr"
import { requireAdmin } from "@/features/auth/session"
import { getAdminDashboardOverview } from "@/features/reports/queries/reports.queries"
import { formatDateMY, formatRM } from "@/lib/format"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

export default async function AdminOverviewPage() {
  await requireAdmin()
  const {
    stats,
    recentPendingBorrowings,
    urgentOverdueLoans,
    pendingExtensions,
    categorySummary,
  } = await getAdminDashboardOverview()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Library Overview</h1>
          <p className="text-sm text-muted-foreground">
            Real-time operational snapshot across inventory, borrowing approvals, extensions, and
            fines.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" variant="outline" render={<Link href="/admin/books" />}>
            <BooksIcon className="size-4" />
            Manage Catalog
          </Button>
          <Button size="sm" render={<Link href="/admin/borrowings" />}>
            <ClipboardTextIcon className="size-4" />
            Review Queue
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Pending Borrowings</CardDescription>
            <ClipboardTextIcon className="size-4 text-warning" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tabular-nums">{stats.pendingBorrowingsCount}</div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Awaiting approval</span>
              <Link href="/admin/borrowings" className="font-medium text-primary hover:underline">
                Open queue →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Overdue Copies</CardDescription>
            <WarningCircleIcon className="size-4 text-destructive" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tabular-nums text-destructive">
              {stats.overdueCopiesCount}
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Unreturned past due date</span>
              <Link href="/admin/fines" className="font-medium text-primary hover:underline">
                View overdue →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Unpaid Fines</CardDescription>
            <CurrencyCircleDollarIcon className="size-4 text-destructive" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="font-mono text-2xl font-bold tabular-nums">
              {formatRM(stats.unpaidFinesTotal)}
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{stats.unpaidFinesCount} unpaid fine(s)</span>
              <Link href="/admin/fines" className="font-medium text-primary hover:underline">
                Settle fines →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Pending Extensions</CardDescription>
            <CalendarPlusIcon className="size-4 text-info" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tabular-nums">{stats.pendingExtensionsCount}</div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Due-date extension requests</span>
              <Link href="/admin/extensions" className="font-medium text-primary hover:underline">
                Review →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Physical Inventory</CardDescription>
            <BooksIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tabular-nums">
              {stats.availableCopies}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {stats.totalCopies} available
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {stats.totalTitles} titles · {stats.borrowedCopies} borrowed
              </span>
              <Link href="/admin/books" className="font-medium text-primary hover:underline">
                Catalog →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Registered Accounts</CardDescription>
            <UsersIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold tabular-nums">{stats.totalMembers}</div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Members · {stats.totalAdmins} admin(s)</span>
              <Link href="/admin/reports" className="font-medium text-primary hover:underline">
                Full reports →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Queues */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pending Borrowing Queue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-base">Pending Borrowing Queue</CardTitle>
              <CardDescription>Requests awaiting approval &amp; copy checkout</CardDescription>
            </div>
            <Button size="xs" variant="ghost" className="shrink-0" render={<Link href="/admin/borrowings" />}>
              View all
              <ArrowRightIcon className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {recentPendingBorrowings.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No pending borrowing requests right now.
              </p>
            ) : (
              <div className="divide-y">
                {recentPendingBorrowings.map((item) => (
                  <div
                    key={item.borrowingId}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold">
                          #BRW-{item.borrowingId}
                        </span>
                        <span className="truncate text-sm font-medium">{item.memberName}</span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.copyCount} copy(ies): {item.bookTitles}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status="Pending" />
                      <div className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                        {formatDateMY(item.requestDate)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Urgent Overdue Books */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-base">Urgent Overdue Copies</CardTitle>
              <CardDescription>Active loans accruing RM 0.50/day fine</CardDescription>
            </div>
            <Button size="xs" variant="ghost" className="shrink-0" render={<Link href="/admin/fines" />}>
              Manage fines
              <ArrowRightIcon className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {urgentOverdueLoans.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Great news — no overdue book copies today.
              </p>
            ) : (
              <div className="divide-y">
                {urgentOverdueLoans.map((item) => (
                  <div
                    key={item.detailId}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.bookTitle}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.memberName} · Copy #{item.copyId} · Due {formatDateMY(item.dueDate)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge
                        status="Overdue"
                        customLabel={`${item.overdueDays}d late`}
                      />
                      <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-destructive">
                        {formatRM(item.estimatedFine)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Pending Extensions + Category Health */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-base">Pending Extension Requests</CardTitle>
              <CardDescription>Member requests to extend current due dates</CardDescription>
            </div>
            <Button size="xs" variant="ghost" className="shrink-0" render={<Link href="/admin/extensions" />}>
              Review all
              <ArrowRightIcon className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {pendingExtensions.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No pending extension requests.
              </p>
            ) : (
              <div className="divide-y">
                {pendingExtensions.map((ext) => (
                  <div
                    key={ext.extensionId}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{ext.bookTitle}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {ext.memberName} · Copy #{ext.copyId}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-xs tabular-nums">
                      <div className="font-medium text-foreground">
                        → {formatDateMY(ext.requestedDueDate)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        from {formatDateMY(ext.currentDueDate)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="min-w-0">
              <CardTitle className="text-base">Catalog Availability by Category</CardTitle>
              <CardDescription>Live copy circulation across categories</CardDescription>
            </div>
            <Button size="xs" variant="ghost" className="shrink-0" render={<Link href="/admin/reports" />}>
              Full report
              <ArrowRightIcon className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {categorySummary.map((cat) => {
              const availPct =
                cat.totalCopies > 0
                  ? Math.round((cat.availableCopies / cat.totalCopies) * 100)
                  : 0
              return (
                <div key={cat.categoryId} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-medium">{cat.categoryName}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {cat.availableCopies}/{cat.totalCopies} available ({cat.titleCount} titles)
                    </span>
                  </div>
                  <Progress value={availPct} className="h-1.5" />
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
