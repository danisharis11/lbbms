"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CheckCircleIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
  ArrowSquareOutIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"
import type { ActiveOverdueLoanItem, FineRecord } from "@/features/fines/types"
import {
  sendFineNoticeAction,
  sendOverdueReminderAction,
  settleFinePaymentAction,
} from "@/features/fines/actions/fines.actions"
import { formatDateMY, formatRM } from "@/lib/format"
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Spinner } from "@/components/ui/spinner"

interface AdminFinesManagerProps {
  fines: FineRecord[]
  overdueLoans: ActiveOverdueLoanItem[]
}

export function AdminFinesManager({ fines, overdueLoans }: AdminFinesManagerProps) {
  const router = useRouter()
  const [search, setSearch] = React.useState("")
  const [settleTarget, setSettleTarget] = React.useState<FineRecord | null>(null)
  const [settling, setSettling] = React.useState(false)
  const [sendingEmailKeys, setSendingEmailKeys] = React.useState<Set<string>>(() => new Set())

  const filteredFines = React.useMemo(() => {
    const searchQuery = search.trim().toLowerCase()
    if (!searchQuery) return fines
    return fines.filter(
      (fine) =>
        fine.memberName.toLowerCase().includes(searchQuery) ||
        fine.memberEmail.toLowerCase().includes(searchQuery) ||
        fine.bookTitle.toLowerCase().includes(searchQuery) ||
        String(fine.fineId).includes(searchQuery) ||
        String(fine.copyId).includes(searchQuery)
    )
  }, [fines, search])

  const filteredOverdue = React.useMemo(() => {
    const searchQuery = search.trim().toLowerCase()
    if (!searchQuery) return overdueLoans
    return overdueLoans.filter(
      (overdueLoan) =>
        overdueLoan.memberName.toLowerCase().includes(searchQuery) ||
        overdueLoan.memberEmail.toLowerCase().includes(searchQuery) ||
        overdueLoan.bookTitle.toLowerCase().includes(searchQuery) ||
        String(overdueLoan.copyId).includes(searchQuery)
    )
  }, [overdueLoans, search])

  const unpaidFines = React.useMemo(
    () => filteredFines.filter((fine) => fine.paymentStatus === "Unpaid"),
    [filteredFines]
  )
  const paidFines = React.useMemo(
    () => filteredFines.filter((fine) => fine.paymentStatus === "Paid"),
    [filteredFines]
  )

  const totalUnpaidAmount = fines
    .filter((fine) => fine.paymentStatus === "Unpaid")
    .reduce((sum, fine) => sum + fine.fineAmount, 0)
  const totalPaidAmount = fines
    .filter((fine) => fine.paymentStatus === "Paid")
    .reduce((sum, fine) => sum + fine.fineAmount, 0)
  const totalAccruingOverdue = overdueLoans.reduce(
    (sum, item) => sum + item.estimatedFine,
    0
  )

  async function handleConfirmSettle() {
    if (!settleTarget) return
    setSettling(true)
    try {
      const result = await settleFinePaymentAction(settleTarget.fineId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? "Fine payment recorded.")
      setSettleTarget(null)
      router.refresh()
    } catch {
      toast.error("Unable to record fine payment. Please try again.")
    } finally {
      setSettling(false)
    }
  }

  async function handleSendFineEmail(fineId: number) {
    const key = `fine-${fineId}`
    setSendingEmailKeys((previous) => new Set(previous).add(key))
    try {
      const result = await sendFineNoticeAction(fineId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }

      if (result.data.previewUrl) {
        toast.success(result.message ?? "Fine notice generated.", {
          action: {
            label: "Open Preview",
            onClick: () => window.open(result.data.previewUrl, "_blank", "noopener,noreferrer"),
          },
        })
      } else {
        toast.success(result.message ?? "Fine notice processed.")
      }
    } catch {
      toast.error("Unable to send fine notice email. Please try again.")
    } finally {
      setSendingEmailKeys((previous) => {
        const next = new Set(previous)
        next.delete(key)
        return next
      })
    }
  }

  async function handleSendOverdueWarning(detailId: number) {
    const key = `overdue-${detailId}`
    setSendingEmailKeys((previous) => new Set(previous).add(key))
    try {
      const result = await sendOverdueReminderAction(detailId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }

      if (result.data.previewUrl) {
        toast.success(result.message ?? "Overdue warning generated.", {
          action: {
            label: "Open Preview",
            onClick: () => window.open(result.data.previewUrl, "_blank", "noopener,noreferrer"),
          },
        })
      } else {
        toast.success(result.message ?? "Overdue reminder processed.")
      }
    } catch {
      toast.error("Unable to send overdue reminder email. Please try again.")
    } finally {
      setSendingEmailKeys((previous) => {
        const next = new Set(previous)
        next.delete(key)
        return next
      })
    }
  }

  function renderFinesTable(items: FineRecord[], emptyTitle: string, emptyDescription: string) {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={<CurrencyCircleDollarIcon className="size-6" />}
          title={emptyTitle}
          description={emptyDescription}
        />
      )
    }

    return (
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fine</TableHead>
              <TableHead>Member</TableHead>
              <TableHead>Book &amp; Copy</TableHead>
              <TableHead>Due / Return</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((fine) => {
              const emailKey = `fine-${fine.fineId}`
              const isSending = sendingEmailKeys.has(emailKey)

              return (
                <TableRow key={fine.fineId}>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold">#F-{fine.fineId}</div>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {formatDateMY(fine.fineDate)}
                    </div>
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
                    <div
                      className="line-clamp-2 leading-snug font-medium"
                      title={fine.bookTitle}
                    >
                      {fine.bookTitle}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      Copy #{fine.copyId} · Loan #{fine.borrowingId}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    <div>Due: {formatDateMY(fine.dueDate)}</div>
                    <div className="text-muted-foreground">
                      Ret: {formatDateMY(fine.returnDate)} ({fine.overdueDays}d)
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold tabular-nums">
                    {formatRM(fine.fineAmount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={fine.paymentStatus} />
                  </TableCell>
                  <TableCell className="whitespace-normal text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {fine.paymentStatus === "Unpaid" ? (
                        <>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={isSending}
                            onClick={() => void handleSendFineEmail(fine.fineId)}
                          >
                            {isSending ? (
                              <Spinner className="size-3.5" />
                            ) : (
                              <EnvelopeSimpleIcon className="size-3.5" />
                            )}
                            Send Notice
                          </Button>
                          <Button
                            size="xs"
                            onClick={() => setSettleTarget(fine)}
                          >
                            <CheckCircleIcon className="size-3.5" weight="bold" />
                            Mark Paid
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Settled at counter</span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Fines &amp; Overdue Notices</h1>
          <p className="text-sm text-muted-foreground">
            Fixed late fee rate is <strong className="text-foreground">RM 0.50 / day</strong>.
            Record counter fine settlements and trigger email notices.
          </p>
        </div>
        <div className="relative w-full shrink-0 sm:w-64 lg:w-72">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member, book, or ID..."
            className="pl-8"
          />
        </div>
      </div>

      <Alert>
        <CurrencyCircleDollarIcon className="size-4" />
        <AlertTitle>Counter Payment Only (Proposal Scope 1.7)</AlertTitle>
        <AlertDescription>
          No online payment gateway is integrated. Librarians collect payment physically at the
          counter and click <strong>Mark Paid</strong> to lift the member&apos;s borrowing block
          (Business Rule 4).
        </AlertDescription>
      </Alert>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding Unpaid Fines</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums text-destructive">
              {formatRM(totalUnpaidAmount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {fines.filter((fine) => fine.paymentStatus === "Unpaid").length} unpaid fine record(s)
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Accruing Overdue (Unreturned)</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums text-warning">
              {formatRM(totalAccruingOverdue)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overdueLoans.length} active overdue book copy(ies) not yet returned
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Collected Fines (Paid)</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums text-success">
              {formatRM(totalPaidAmount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {fines.filter((fine) => fine.paymentStatus === "Paid").length} settled fine record(s)
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="unpaid" className="space-y-4">
        <TabsList>
          <TabsTrigger value="unpaid">Unpaid Fines ({unpaidFines.length})</TabsTrigger>
          <TabsTrigger value="overdue">
            Currently Overdue ({filteredOverdue.length})
          </TabsTrigger>
          <TabsTrigger value="paid">Paid History ({paidFines.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="unpaid">
          {renderFinesTable(
            unpaidFines,
            "No unpaid fines",
            "All recorded overdue fines have been settled at the library counter."
          )}
        </TabsContent>

        <TabsContent value="overdue">
          {filteredOverdue.length === 0 ? (
            <EmptyState
              icon={<WarningCircleIcon className="size-6" />}
              title="No active overdue loans"
              description="All currently borrowed book copies are within their due dates."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Book &amp; Copy</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Days Late</TableHead>
                    <TableHead className="text-right">Est. Fine</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOverdue.map((item) => {
                    const emailKey = `overdue-${item.detailId}`
                    const isSending = sendingEmailKeys.has(emailKey)

                    return (
                      <TableRow key={item.detailId}>
                        <TableCell className="min-w-36 max-w-52 whitespace-normal">
                          <div className="leading-snug font-medium break-words">
                            {item.memberName}
                          </div>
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
                        <TableCell className="min-w-44 max-w-60 whitespace-normal">
                          <div
                            className="line-clamp-2 leading-snug font-medium"
                            title={item.bookTitle}
                          >
                            {item.bookTitle}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            Copy #{item.copyId} · Loan #{item.borrowingId}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-medium tabular-nums text-destructive">
                          {formatDateMY(item.dueDate)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status="Overdue"
                            customLabel={`${item.overdueDays} day(s) late`}
                          />
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold tabular-nums text-destructive">
                          {formatRM(item.estimatedFine)}
                        </TableCell>
                        <TableCell className="whitespace-normal text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={isSending}
                              onClick={() => void handleSendOverdueWarning(item.detailId)}
                            >
                              {isSending ? (
                                <Spinner className="size-3.5" />
                              ) : (
                                <EnvelopeSimpleIcon className="size-3.5" />
                              )}
                              Send Warning
                            </Button>
                            <Button
                              size="xs"
                              render={<Link href="/admin/borrowings" />}
                            >
                              Process Return
                              <ArrowSquareOutIcon className="size-3.5" />
                            </Button>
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

        <TabsContent value="paid">
          {renderFinesTable(
            paidFines,
            "No paid fine history yet",
            "Settled fines will appear here for auditing and reporting."
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={settleTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSettleTarget(null)
        }}
        title={`Record Counter Payment for Fine #F-${settleTarget?.fineId ?? ""}?`}
        description={`Confirm that ${settleTarget?.memberName ?? "the member"} has paid ${formatRM(settleTarget?.fineAmount)} in full at the library counter for "${settleTarget?.bookTitle ?? ""}" (Copy #${settleTarget?.copyId ?? ""}).`}
        confirmLabel="Confirm Payment Received"
        loading={settling}
        onConfirm={handleConfirmSettle}
      />
    </div>
  )
}
