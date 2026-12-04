"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  BooksIcon,
  CalendarPlusIcon,
  ClockCountdownIcon,
  CurrencyCircleDollarIcon,
  ProhibitIcon,
  BookOpenUserIcon,
} from "@phosphor-icons/react"
import type {
  BorrowingDetailItem,
  BorrowingRecord,
} from "@/features/borrowing/types"
import type { ExtensionRequestRecord } from "@/features/extensions/types"
import { cancelBorrowingRequestAction } from "@/features/borrowing/actions/borrowing.actions"
import { requestExtensionAction } from "@/features/extensions/actions/extension.actions"
import {
  addDaysISO,
  calculateFineAmount,
  formatDateMY,
  formatRM,
  MAX_EXTENSION_DAYS,
} from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { StatusBadge } from "@/components/shared/status-badge"
import { QuotaMeter, type MemberEligibility } from "@/components/shared/quota-meter"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState } from "@/components/shared/empty-state"

interface MemberBorrowingsViewProps {
  borrowings: BorrowingRecord[]
  extensions: ExtensionRequestRecord[]
  eligibility: MemberEligibility
}

export function MemberBorrowingsView({
  borrowings,
  extensions,
  eligibility,
}: MemberBorrowingsViewProps) {
  const [cancelTargetId, setCancelTargetId] = React.useState<number | null>(null)
  const [cancelPending, setCancelPending] = React.useState(false)

  const [extItem, setExtItem] = React.useState<BorrowingDetailItem | null>(null)
  const [requestedDueDate, setRequestedDueDate] = React.useState("")
  const [extPending, setExtPending] = React.useState(false)

  const activeAndPending = borrowings.filter(
    (borrowing) =>
      borrowing.borrowingStatus === "Approved" || borrowing.borrowingStatus === "Pending"
  )
  const historyRecords = borrowings.filter(
    (borrowing) =>
      borrowing.borrowingStatus === "Returned" ||
      borrowing.borrowingStatus === "Rejected" ||
      borrowing.borrowingStatus === "Cancelled"
  )
  const fineItems = borrowings.flatMap((borrowing) =>
    borrowing.items
      .filter((item) => item.fineId !== null)
      .map((item) => ({ ...item, borrowingDate: borrowing.borrowingDate }))
  )

  function openExtensionDialog(item: BorrowingDetailItem) {
    setExtItem(item)
    if (item.dueDate) {
      setRequestedDueDate(addDaysISO(item.dueDate, MAX_EXTENSION_DAYS))
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTargetId) return
    setCancelPending(true)
    try {
      const result = await cancelBorrowingRequestAction(cancelTargetId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? "Request cancelled.")
      setCancelTargetId(null)
    } catch {
      toast.error("Unable to cancel request. Please try again.")
    } finally {
      setCancelPending(false)
    }
  }

  async function handleSubmitExtension(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!extItem) return
    setExtPending(true)
    try {
      const result = await requestExtensionAction({
        detailId: extItem.detailId,
        requestedDueDate,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? "Extension requested.")
      setExtItem(null)
    } catch {
      toast.error("Unable to submit extension request. Please try again.")
    } finally {
      setExtPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">My Borrowings &amp; Fines</h1>
          <p className="text-xs text-muted-foreground">
            Track active loans, cancel pending requests, request extensions before due dates, and check fine records.
          </p>
        </div>
        <Button render={<Link href="/catalog" />}>
          <BooksIcon className="size-4" />
          Browse Catalog
        </Button>
      </div>

      <QuotaMeter eligibility={eligibility} />

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">
            <BookOpenUserIcon className="size-3.5" />
            Active &amp; Pending ({activeAndPending.length})
          </TabsTrigger>
          <TabsTrigger value="extensions">
            <CalendarPlusIcon className="size-3.5" />
            Extensions ({extensions.length})
          </TabsTrigger>
          <TabsTrigger value="fines">
            <CurrencyCircleDollarIcon className="size-3.5" />
            Fines ({fineItems.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            <ClockCountdownIcon className="size-3.5" />
            History ({historyRecords.length})
          </TabsTrigger>
        </TabsList>

        {/* Active & Pending */}
        <TabsContent value="active" className="space-y-4 pt-3">
          {activeAndPending.length === 0 ? (
            <EmptyState
              icon={<BookOpenUserIcon className="size-5" />}
              title="No active or pending borrowings"
              description="Visit the book catalog to search for available books and submit a borrowing request."
              action={
                <Button render={<Link href="/catalog" />}>Explore Book Catalog</Button>
              }
            />
          ) : (
            activeAndPending.map((borrowing) => (
              <Card key={borrowing.borrowingId}>
                <CardHeader className="border-b">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <CardTitle className="font-mono text-sm">
                          Borrowing #{borrowing.borrowingId}
                        </CardTitle>
                        <StatusBadge status={borrowing.borrowingStatus} />
                      </div>
                      <CardDescription>
                        Requested: {formatDateMY(borrowing.requestDate)}
                        {borrowing.approvalDate
                          ? ` · Approved: ${formatDateMY(borrowing.approvalDate)}`
                          : " · Awaiting librarian approval"}
                      </CardDescription>
                    </div>

                    {borrowing.borrowingStatus === "Pending" ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setCancelTargetId(borrowing.borrowingId)}
                      >
                        <ProhibitIcon className="size-3.5" />
                        Cancel Request
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Book Title</TableHead>
                        <TableHead>Copy</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Item Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {borrowing.items.map((item) => {
                        const accruedEstimate = item.isOverdue
                          ? calculateFineAmount(item.overdueDays)
                          : 0
                        const canRequestExtension =
                          borrowing.borrowingStatus === "Approved" &&
                          Boolean(item.dueDate) &&
                          !item.returnDate &&
                          !item.isOverdue &&
                          !item.pendingExtensionId &&
                          !eligibility.isBlocked

                        return (
                          <TableRow key={item.detailId}>
                            <TableCell className="min-w-48 max-w-80 whitespace-normal">
                              <p
                                className="line-clamp-2 leading-snug font-medium text-foreground"
                                title={item.bookTitle}
                              >
                                {item.bookTitle}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {item.bookAuthor} · <span className="font-mono">{item.isbn}</span>
                              </p>
                            </TableCell>
                            <TableCell className="font-mono text-xs tabular-nums">
                              #{item.copyId}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {item.dueDate ? formatDateMY(item.dueDate) : "Upon approval"}
                              {item.isOverdue ? (
                                <p className="text-[11px] font-medium text-destructive">
                                  {item.overdueDays} day(s) late · Est. {formatRM(accruedEstimate)}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              {item.returnDate ? (
                                <StatusBadge
                                  status="Returned"
                                  customLabel={`Returned ${formatDateMY(item.returnDate)}`}
                                />
                              ) : item.isOverdue ? (
                                <StatusBadge status="Overdue" />
                              ) : borrowing.borrowingStatus === "Pending" ? (
                                <StatusBadge status="Pending" />
                              ) : (
                                <StatusBadge status="Borrowed" customLabel="Active Loan" />
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {borrowing.borrowingStatus === "Approved" && !item.returnDate ? (
                                item.pendingExtensionId ? (
                                  <StatusBadge
                                    status="Pending"
                                    customLabel="Extension Pending"
                                  />
                                ) : (
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    disabled={!canRequestExtension}
                                    onClick={() => openExtensionDialog(item)}
                                    title={
                                      eligibility.isBlocked
                                        ? "Blocked due to overdue books or unpaid fines"
                                        : item.isOverdue
                                          ? "Cannot extend an overdue book"
                                          : "Request up to 7-day extension"
                                    }
                                  >
                                    <CalendarPlusIcon className="size-3.5" />
                                    Request Extension
                                  </Button>
                                )
                              ) : borrowing.borrowingStatus === "Pending" ? (
                                <span className="text-[11px] text-muted-foreground">
                                  Waiting for admin approval
                                </span>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Extensions */}
        <TabsContent value="extensions" className="pt-3">
          {extensions.length === 0 ? (
            <EmptyState
              icon={<CalendarPlusIcon className="size-5" />}
              title="No extension requests yet"
              description="You can request a loan extension for any active, non-overdue book before its due date."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Req. ID</TableHead>
                    <TableHead>Book &amp; Copy</TableHead>
                    <TableHead>Request Date</TableHead>
                    <TableHead>Requested Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reviewed By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {extensions.map((ext) => (
                    <TableRow key={ext.extensionId}>
                      <TableCell className="font-mono tabular-nums">
                        #{ext.extensionId}
                      </TableCell>
                      <TableCell className="min-w-48 max-w-80 whitespace-normal">
                        <p className="line-clamp-2 leading-snug font-medium" title={ext.bookTitle}>
                          {ext.bookTitle}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Copy #{ext.copyId} · Borrowing #{ext.borrowingId}
                        </p>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateMY(ext.requestDate)}
                      </TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {formatDateMY(ext.requestedDueDate)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={ext.approvalStatus} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {ext.adminName ?? "Awaiting review"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Fines */}
        <TabsContent value="fines" className="pt-3">
          {fineItems.length === 0 ? (
            <EmptyState
              icon={<CurrencyCircleDollarIcon className="size-5" />}
              title="No fine records"
              description="Great job returning your borrowed books on time! Overdue books incur RM 0.50 per day."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fine ID</TableHead>
                    <TableHead>Book &amp; Copy</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Return Date</TableHead>
                    <TableHead>Fine Amount</TableHead>
                    <TableHead>Payment Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fineItems.map((item) => (
                    <TableRow key={item.fineId}>
                      <TableCell className="font-mono tabular-nums">#{item.fineId}</TableCell>
                      <TableCell className="min-w-48 max-w-80 whitespace-normal">
                        <p className="line-clamp-2 leading-snug font-medium" title={item.bookTitle}>
                          {item.bookTitle}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Copy #{item.copyId}
                        </p>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateMY(item.dueDate)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateMY(item.returnDate)}
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatRM(item.fineAmount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.finePaymentStatus ?? "Unpaid"} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* History */}
        <TabsContent value="history" className="pt-3">
          {historyRecords.length === 0 ? (
            <EmptyState
              icon={<ClockCountdownIcon className="size-5" />}
              title="No past borrowing history"
              description="Completed, rejected, and cancelled borrowing transactions will appear here."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Borrowing ID</TableHead>
                    <TableHead>Books</TableHead>
                    <TableHead>Request Date</TableHead>
                    <TableHead>Approval Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historyRecords.map((borrowing) => (
                    <TableRow key={borrowing.borrowingId}>
                      <TableCell className="font-mono tabular-nums">
                        #{borrowing.borrowingId}
                      </TableCell>
                      <TableCell className="min-w-56 max-w-md whitespace-normal">
                        <ul className="space-y-1">
                          {borrowing.items.map((item) => (
                            <li key={item.detailId} className="text-xs leading-snug">
                              <span className="font-medium">{item.bookTitle}</span>{" "}
                              <span className="font-mono text-[11px] text-muted-foreground">
                                (Copy #{item.copyId}
                                {item.returnDate ? `, returned ${formatDateMY(item.returnDate)}` : ""})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateMY(borrowing.requestDate)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateMY(borrowing.approvalDate)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={borrowing.borrowingStatus} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Cancel Pending Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTargetId)}
        onOpenChange={(open) => {
          if (!open) setCancelTargetId(null)
        }}
        title={`Cancel Borrowing Request #${cancelTargetId ?? ""}?`}
        description="Once cancelled, this pending request cannot be undone and your borrowing quota slot will be freed immediately."
        confirmLabel="Cancel Request"
        destructive
        loading={cancelPending}
        onConfirm={handleConfirmCancel}
      />

      {/* Extension Request Dialog */}
      <Dialog
        open={Boolean(extItem)}
        onOpenChange={(open) => {
          if (!open) setExtItem(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          {extItem && extItem.dueDate ? (
            <>
              <DialogHeader>
                <DialogTitle>Request Borrowing Extension</DialogTitle>
                <DialogDescription>
                  Request up to {MAX_EXTENSION_DAYS} additional days for{" "}
                  <strong>{extItem.bookTitle}</strong> (Copy #{extItem.copyId}).
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitExtension} className="space-y-4">
                <div className="rounded-lg border bg-muted/40 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Current Due Date</span>
                    <strong className="tabular-nums">{formatDateMY(extItem.dueDate)}</strong>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-muted-foreground">Maximum Allowed Date</span>
                    <strong className="tabular-nums">
                      {formatDateMY(addDaysISO(extItem.dueDate, MAX_EXTENSION_DAYS))}
                    </strong>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ext-due-date">Requested New Due Date</Label>
                  <Input
                    id="ext-due-date"
                    type="date"
                    required
                    min={addDaysISO(extItem.dueDate, 1)}
                    max={addDaysISO(extItem.dueDate, MAX_EXTENSION_DAYS)}
                    value={requestedDueDate}
                    onChange={(e) => setRequestedDueDate(e.target.value)}
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setExtItem(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={extPending}>
                    {extPending ? <Spinner className="size-3.5" /> : null}
                    Submit Extension Request
                  </Button>
                </DialogFooter>
              </form>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
