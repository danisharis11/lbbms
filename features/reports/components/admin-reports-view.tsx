"use client"

import * as React from "react"
import {
  BooksIcon,
  ChartBarIcon,
  ClockIcon,
  CurrencyCircleDollarIcon,
  PrinterIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"
import type { AdminReportsData } from "@/features/reports/types"
import { formatDateMY, formatRM } from "@/lib/format"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

interface AdminReportsViewProps {
  data: AdminReportsData
}

export function AdminReportsView({ data }: AdminReportsViewProps) {
  const {
    stats,
    activeBorrowedCopies,
    pendingBorrowings,
    pendingExtensions,
    overdueLoans,
    fines,
    categorySummary,
  } = data

  const totalPendingRequests = pendingBorrowings.length + pendingExtensions.length
  const totalFinesBilled = stats.unpaidFinesTotal + stats.paidFinesTotal

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Summary Reports</h1>
          <p className="text-sm text-muted-foreground">
            Module 5 live SQL summary reports covering active loans, pending requests, overdue
            books, fines, and inventory availability.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 self-start print:hidden sm:self-auto"
          onClick={() => window.print()}
        >
          <PrinterIcon className="size-4" />
          Print Report
        </Button>
      </div>

      {/* Executive Summary KPI Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Borrowed Copies</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {activeBorrowedCopies.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Across {stats.activeLoansCount} active borrowing record(s)
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Pending Requests</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-warning">
              {totalPendingRequests}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {pendingBorrowings.length} borrowing · {pendingExtensions.length} extension(s)
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overdue Copies</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-destructive">
              {overdueLoans.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Past due date &amp; not yet returned
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Fines (Unpaid / Billed)</CardDescription>
            <CardTitle className="font-mono text-xl tabular-nums">
              <span className="text-destructive">{formatRM(stats.unpaidFinesTotal)}</span>{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {formatRM(totalFinesBilled)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {stats.unpaidFinesCount} unpaid · {formatRM(stats.paidFinesTotal)} collected
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList className="flex flex-wrap group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="active">
            Active Borrowings ({activeBorrowedCopies.length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            Pending Requests ({totalPendingRequests})
          </TabsTrigger>
          <TabsTrigger value="overdue">
            Overdue Books ({overdueLoans.length})
          </TabsTrigger>
          <TabsTrigger value="fines">Fine Records ({fines.length})</TabsTrigger>
          <TabsTrigger value="inventory">
            Inventory ({categorySummary.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. Active Borrowings Summary */}
        <TabsContent value="active">
          {activeBorrowedCopies.length === 0 ? (
            <EmptyState
              icon={<BooksIcon className="size-6" />}
              title="No active borrowed copies"
              description="There are currently no unreturned approved loans."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan / Copy</TableHead>
                    <TableHead>Book Title &amp; Category</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Borrowed On</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeBorrowedCopies.map((item) => (
                    <TableRow key={item.detailId}>
                      <TableCell className="font-mono text-xs">
                        #{item.borrowingId} · Copy #{item.copyId}
                      </TableCell>
                      <TableCell className="min-w-44 max-w-64 whitespace-normal">
                        <div className="line-clamp-2 leading-snug font-medium" title={item.bookTitle}>
                          {item.bookTitle}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.categoryName} · {item.isbn}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-36 max-w-48 whitespace-normal">
                        <div className="leading-snug font-medium break-words">{item.memberName}</div>
                        <div
                          className="truncate font-mono text-[11px] text-muted-foreground"
                          title={item.memberEmail}
                        >
                          {item.memberEmail}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {formatDateMY(item.borrowingDate)}
                      </TableCell>
                      <TableCell className="text-xs font-medium tabular-nums">
                        {formatDateMY(item.dueDate)}
                      </TableCell>
                      <TableCell>
                        {item.overdueDays > 0 ? (
                          <StatusBadge
                            status="Overdue"
                            customLabel={`Overdue (${item.overdueDays}d)`}
                          />
                        ) : (
                          <StatusBadge status="Approved" customLabel="On Time" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* 2. Pending Requests Summary (Borrowing + Extension) */}
        <TabsContent value="pending" className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold tracking-tight">
              Pending Borrowing Requests ({pendingBorrowings.length})
            </h2>
            {pendingBorrowings.length === 0 ? (
              <EmptyState
                icon={<ClockIcon className="size-6" />}
                title="No pending borrowing requests"
                description="All borrowing applications have been processed."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Loan ID</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead>Request Date</TableHead>
                      <TableHead>Copies</TableHead>
                      <TableHead>Requested Books</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingBorrowings.map((item) => (
                      <TableRow key={item.borrowingId}>
                        <TableCell className="font-mono text-xs font-medium">
                          #BRW-{item.borrowingId}
                        </TableCell>
                        <TableCell className="min-w-36 max-w-48 whitespace-normal">
                          <div className="leading-snug font-medium break-words">{item.memberName}</div>
                          <div
                            className="truncate font-mono text-[11px] text-muted-foreground"
                            title={item.memberEmail}
                          >
                            {item.memberEmail}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {formatDateMY(item.requestDate)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{item.copyCount}</TableCell>
                        <TableCell className="min-w-48 max-w-md whitespace-normal text-xs leading-snug text-muted-foreground">
                          {item.bookTitles}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold tracking-tight">
              Pending Extension Requests ({pendingExtensions.length})
            </h2>
            {pendingExtensions.length === 0 ? (
              <EmptyState
                icon={<ClockIcon className="size-6" />}
                title="No pending extension requests"
                description="All extension requests have been processed."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ext ID</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead>Book &amp; Copy</TableHead>
                      <TableHead>Current Due</TableHead>
                      <TableHead>Requested Due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingExtensions.map((ext) => (
                      <TableRow key={ext.extensionId}>
                        <TableCell className="font-mono text-xs font-medium">
                          #EXT-{ext.extensionId}
                        </TableCell>
                        <TableCell className="min-w-36 max-w-48 whitespace-normal">
                          <div className="leading-snug font-medium break-words">{ext.memberName}</div>
                          <div
                            className="truncate font-mono text-[11px] text-muted-foreground"
                            title={ext.memberEmail}
                          >
                            {ext.memberEmail}
                          </div>
                        </TableCell>
                        <TableCell className="min-w-44 max-w-64 whitespace-normal">
                          <div className="line-clamp-2 leading-snug font-medium" title={ext.bookTitle}>
                            {ext.bookTitle}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            Copy #{ext.copyId}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {formatDateMY(ext.currentDueDate)}
                        </TableCell>
                        <TableCell className="text-xs font-semibold tabular-nums">
                          {formatDateMY(ext.requestedDueDate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* 3. Overdue Books Report */}
        <TabsContent value="overdue">
          {overdueLoans.length === 0 ? (
            <EmptyState
              icon={<WarningCircleIcon className="size-6" />}
              title="Zero overdue books"
              description="Every active loan is currently on schedule."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan / Copy</TableHead>
                    <TableHead>Book Title</TableHead>
                    <TableHead>Borrower &amp; Contact</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Days Late</TableHead>
                    <TableHead className="text-right">Accrued Fine</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overdueLoans.map((item) => (
                    <TableRow key={item.detailId}>
                      <TableCell className="font-mono text-xs">
                        #{item.borrowingId} · Copy #{item.copyId}
                      </TableCell>
                      <TableCell className="min-w-44 max-w-60 whitespace-normal">
                        <div className="line-clamp-2 leading-snug font-medium" title={item.bookTitle}>
                          {item.bookTitle}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {item.isbn}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-36 max-w-52 whitespace-normal">
                        <div className="leading-snug font-medium break-words">{item.memberName}</div>
                        <div
                          className="truncate font-mono text-[11px] text-muted-foreground"
                          title={item.memberEmail}
                        >
                          {item.memberEmail}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {item.memberContact}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium tabular-nums text-destructive">
                        {formatDateMY(item.dueDate)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status="Overdue"
                          customLabel={`${item.overdueDays} day(s)`}
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold tabular-nums text-destructive">
                        {formatRM(item.estimatedFine)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* 4. Fine Records Summary */}
        <TabsContent value="fines">
          {fines.length === 0 ? (
            <EmptyState
              icon={<CurrencyCircleDollarIcon className="size-6" />}
              title="No fine records recorded"
              description="Overdue fines generated upon late book returns will be summarized here."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fine ID</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead>Book &amp; Copy</TableHead>
                    <TableHead>Fine Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fines.map((fine) => (
                    <TableRow key={fine.fineId}>
                      <TableCell className="font-mono text-xs font-medium">
                        #F-{fine.fineId}
                      </TableCell>
                      <TableCell className="min-w-36 max-w-48 whitespace-normal">
                        <div className="leading-snug font-medium break-words">{fine.memberName}</div>
                        <div
                          className="truncate font-mono text-[11px] text-muted-foreground"
                          title={fine.memberEmail}
                        >
                          {fine.memberEmail}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-44 max-w-60 whitespace-normal">
                        <div className="line-clamp-2 leading-snug font-medium" title={fine.bookTitle}>
                          {fine.bookTitle}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          Copy #{fine.copyId} · {fine.overdueDays}d overdue
                        </div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {formatDateMY(fine.fineDate)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={fine.paymentStatus} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold tabular-nums">
                        {formatRM(fine.fineAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* 5. Inventory & Category Availability Summary */}
        <TabsContent value="inventory">
          {categorySummary.length === 0 ? (
            <EmptyState
              icon={<ChartBarIcon className="size-6" />}
              title="No categories in catalog"
              description="Add categories, books, and physical copies to generate inventory metrics."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Titles</TableHead>
                    <TableHead className="text-right">Total Copies</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Borrowed</TableHead>
                    <TableHead className="w-44">Circulation Utilization</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categorySummary.map((cat) => {
                    const pct =
                      cat.totalCopies > 0
                        ? Math.round((cat.borrowedCopies / cat.totalCopies) * 100)
                        : 0
                    return (
                      <TableRow key={cat.categoryId}>
                        <TableCell className="min-w-36 whitespace-normal font-medium">
                          {cat.categoryName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {cat.titleCount}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {cat.totalCopies}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-medium text-success tabular-nums">
                          {cat.availableCopies}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                          {cat.borrowedCopies}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress value={pct} className="h-2 flex-1" />
                            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                              {pct}%
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
