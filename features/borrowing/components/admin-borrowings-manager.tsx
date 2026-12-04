"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  CheckIcon,
  XIcon,
  ArrowUUpLeftIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  ClipboardTextIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"
import type {
  BorrowingDetailItem,
  BorrowingRecord,
} from "@/features/borrowing/types"
import {
  approveBorrowingAction,
  rejectBorrowingAction,
  returnBookCopyAction,
} from "@/features/borrowing/actions/borrowing.actions"
import {
  calculateFineAmount,
  formatDateMY,
  formatRM,
} from "@/lib/format"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState } from "@/components/shared/empty-state"

interface AdminBorrowingsManagerProps {
  borrowings: BorrowingRecord[]
}

export function AdminBorrowingsManager({
  borrowings,
}: AdminBorrowingsManagerProps) {
  const [search, setSearch] = React.useState("")
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const [confirmAction, setConfirmAction] = React.useState<{
    kind: "approve" | "reject" | "return"
    id: number
    title: string
    description: string
    destructive?: boolean
  } | null>(null)
  const [actionPending, setActionPending] = React.useState(false)

  const selectedBorrowing = React.useMemo(
    () => borrowings.find((borrowing) => borrowing.borrowingId === selectedId) ?? null,
    [borrowings, selectedId]
  )

  const matchesSearch = React.useCallback(
    (borrowing: BorrowingRecord) => {
      const searchQuery = search.trim().toLowerCase()
      if (!searchQuery) return true
      return (
        String(borrowing.borrowingId).includes(searchQuery) ||
        borrowing.memberName.toLowerCase().includes(searchQuery) ||
        borrowing.memberEmail.toLowerCase().includes(searchQuery) ||
        borrowing.items.some(
          (item) =>
            item.bookTitle.toLowerCase().includes(searchQuery) ||
            item.isbn.toLowerCase().includes(searchQuery) ||
            String(item.copyId) === searchQuery
        )
      )
    },
    [search]
  )

  const pendingList = borrowings.filter(
    (borrowing) => borrowing.borrowingStatus === "Pending" && matchesSearch(borrowing)
  )
  const activeList = borrowings.filter(
    (borrowing) => borrowing.borrowingStatus === "Approved" && matchesSearch(borrowing)
  )
  const overdueList = borrowings.filter(
    (borrowing) =>
      borrowing.borrowingStatus === "Approved" &&
      borrowing.items.some((item) => item.isOverdue) &&
      matchesSearch(borrowing)
  )
  const returnedList = borrowings.filter(
    (borrowing) =>
      (borrowing.borrowingStatus === "Returned" ||
        borrowing.borrowingStatus === "Rejected" ||
        borrowing.borrowingStatus === "Cancelled") &&
      matchesSearch(borrowing)
  )

  async function handleConfirm() {
    if (!confirmAction) return
    setActionPending(true)
    try {
      if (confirmAction.kind === "approve") {
        const result = await approveBorrowingAction(confirmAction.id)
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        toast.success(result.message ?? "Borrowing approved.")
      } else if (confirmAction.kind === "reject") {
        const result = await rejectBorrowingAction(confirmAction.id)
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        toast.success(result.message ?? "Borrowing rejected.")
      } else {
        const result = await returnBookCopyAction(confirmAction.id)
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        if (result.data.emailPreviewUrl) {
          toast.success(result.message ?? "Book returned.", {
            action: {
              label: "Preview Email",
              onClick: () =>
                window.open(result.data.emailPreviewUrl, "_blank", "noopener,noreferrer"),
            },
          })
        } else {
          toast.success(result.message ?? "Book returned.")
        }
      }
      setConfirmAction(null)
    } catch {
      toast.error("Unable to complete this action. Please try again.")
    } finally {
      setActionPending(false)
    }
  }

  function promptReturn(item: BorrowingDetailItem, memberName: string) {
    const fine = item.isOverdue ? calculateFineAmount(item.overdueDays) : 0
    setConfirmAction({
      kind: "return",
      id: item.detailId,
      title: `Confirm Return of Copy #${item.copyId}?`,
      description:
        fine > 0
          ? `"${item.bookTitle}" borrowed by ${memberName} is ${item.overdueDays} day(s) overdue. Confirming return will mark Copy #${item.copyId} as Available, record an Unpaid fine of ${formatRM(fine)}, and send an SMTP email notice.`
          : `"${item.bookTitle}" borrowed by ${memberName} is being returned on time. Copy #${item.copyId} will be restored to Available.`,
    })
  }

  function renderTable(rows: BorrowingRecord[], emptyTitle: string) {
    if (rows.length === 0) {
      return (
        <EmptyState
          icon={<ClipboardTextIcon className="size-5" />}
          title={emptyTitle}
          description="Matching borrowing records will appear here."
        />
      )
    }

    return (
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Member</TableHead>
              <TableHead>Book Copies</TableHead>
              <TableHead>Request Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((borrowing) => {
              const hasOverdue = borrowing.items.some((item) => item.isOverdue)
              return (
                <TableRow key={borrowing.borrowingId}>
                  <TableCell className="font-mono font-semibold tabular-nums">
                    #{borrowing.borrowingId}
                  </TableCell>
                  <TableCell className="min-w-36 max-w-48 whitespace-normal">
                    <p className="leading-snug font-medium break-words text-foreground">
                      {borrowing.memberName}
                    </p>
                    <p
                      className="truncate font-mono text-[11px] text-muted-foreground"
                      title={borrowing.memberEmail}
                    >
                      {borrowing.memberEmail}
                    </p>
                  </TableCell>
                  <TableCell className="min-w-52 max-w-80 whitespace-normal">
                    <div className="space-y-1.5">
                      {borrowing.items.map((item) => (
                        <div
                          key={item.detailId}
                          className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs"
                        >
                          <span className="font-mono text-[11px] text-muted-foreground">
                            [#{item.copyId}]
                          </span>
                          <span className="leading-snug font-medium break-words">
                            {item.bookTitle}
                          </span>
                          {item.isOverdue ? (
                            <StatusBadge
                              status="Overdue"
                              customLabel={`${item.overdueDays}d late`}
                            />
                          ) : item.returnDate ? (
                            <span className="text-[11px] font-medium text-success">
                              (Returned)
                            </span>
                          ) : item.dueDate ? (
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              (Due {formatDateMY(item.dueDate)})
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatDateMY(borrowing.requestDate)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={borrowing.borrowingStatus} />
                      {hasOverdue ? <StatusBadge status="Overdue" /> : null}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-normal text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {borrowing.borrowingStatus === "Pending" ? (
                        <>
                          <Button
                            size="xs"
                            onClick={() =>
                              setConfirmAction({
                                kind: "approve",
                                id: borrowing.borrowingId,
                                title: `Approve Request #${borrowing.borrowingId}?`,
                                description: `Approving sets a 14-day due date for ${borrowing.items.length} book copy(s) for ${borrowing.memberName} and marks them as Borrowed inside an atomic MySQL transaction.`,
                              })
                            }
                          >
                            <CheckIcon className="size-3.5" weight="bold" />
                            Approve
                          </Button>
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() =>
                              setConfirmAction({
                                kind: "reject",
                                id: borrowing.borrowingId,
                                title: `Reject Request #${borrowing.borrowingId}?`,
                                description: `This marks ${borrowing.memberName}'s pending borrowing request as Rejected.`,
                                destructive: true,
                              })
                            }
                          >
                            <XIcon className="size-3.5" weight="bold" />
                            Reject
                          </Button>
                        </>
                      ) : null}

                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setSelectedId(borrowing.borrowingId)}
                      >
                        <EyeIcon className="size-3.5" />
                        Inspect
                      </Button>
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
      <div>
        <h1 className="text-xl font-bold tracking-tight">Borrowings &amp; Book Returns</h1>
        <p className="text-xs text-muted-foreground">
          Review pending borrowing requests, inspect per-copy due dates, and record book returns with automatic RM 0.50/day fine calculation.
        </p>
      </div>

      <div className="relative max-w-md">
        <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filter by member, email, book title, ISBN, or copy ID..."
          className="pl-8"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pendingList.length})</TabsTrigger>
          <TabsTrigger value="active">Active Loans ({activeList.length})</TabsTrigger>
          <TabsTrigger value="overdue" className="gap-1.5">
            {overdueList.length > 0 ? (
              <WarningCircleIcon className="size-3.5 text-destructive" weight="fill" />
            ) : null}
            Overdue ({overdueList.length})
          </TabsTrigger>
          <TabsTrigger value="closed">
            Returned &amp; Closed ({returnedList.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="pt-3">
          {renderTable(pendingList, "No pending borrowing requests")}
        </TabsContent>
        <TabsContent value="active" className="pt-3">
          {renderTable(activeList, "No active approved loans")}
        </TabsContent>
        <TabsContent value="overdue" className="pt-3">
          {renderTable(overdueList, "No overdue books right now")}
        </TabsContent>
        <TabsContent value="closed" className="pt-3">
          {renderTable(returnedList, "No closed borrowing records")}
        </TabsContent>
      </Tabs>

      {/* Master-Detail Borrowing Sheet Drawer */}
      <Sheet
        open={Boolean(selectedBorrowing)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      >
        <SheetContent className="sm:max-w-lg">
          {selectedBorrowing ? (
            <>
              <SheetHeader className="border-b">
                <div className="flex items-center gap-2">
                  <SheetTitle className="font-mono">
                    Borrowing #{selectedBorrowing.borrowingId}
                  </SheetTitle>
                  <StatusBadge status={selectedBorrowing.borrowingStatus} />
                </div>
                <SheetDescription>
                  {selectedBorrowing.memberName} ({selectedBorrowing.memberEmail} ·{" "}
                  {selectedBorrowing.memberContact})
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Request Date</p>
                    <p className="font-medium tabular-nums">
                      {formatDateMY(selectedBorrowing.requestDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Approval Date</p>
                    <p className="font-medium tabular-nums">
                      {formatDateMY(selectedBorrowing.approvalDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Processed By</p>
                    <p className="font-medium">
                      {selectedBorrowing.adminName ?? "Pending Review"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Total Copies</p>
                    <p className="font-medium tabular-nums">
                      {selectedBorrowing.items.length} copy(s)
                    </p>
                  </div>
                </div>

                {selectedBorrowing.borrowingStatus === "Pending" ? (
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={() =>
                        setConfirmAction({
                          kind: "approve",
                          id: selectedBorrowing.borrowingId,
                          title: `Approve Request #${selectedBorrowing.borrowingId}?`,
                          description: `Set 14-day due date for ${selectedBorrowing.items.length} copy(s) and mark them Borrowed.`,
                        })
                      }
                    >
                      <CheckIcon className="size-4" />
                      Approve Request
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() =>
                        setConfirmAction({
                          kind: "reject",
                          id: selectedBorrowing.borrowingId,
                          title: `Reject Request #${selectedBorrowing.borrowingId}?`,
                          description: `Reject ${selectedBorrowing.memberName}'s pending borrowing request.`,
                          destructive: true,
                        })
                      }
                    >
                      <XIcon className="size-4" />
                      Reject Request
                    </Button>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Borrowed Book Copies (<code className="font-mono">BORROWING_DETAIL</code>)
                  </p>
                  <div className="divide-y rounded-lg border">
                    {selectedBorrowing.items.map((item) => (
                      <div key={item.detailId} className="space-y-2 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-foreground">
                              {item.bookTitle}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              Detail #{item.detailId} · Copy #{item.copyId} · {item.isbn}
                            </p>
                          </div>
                          {item.returnDate ? (
                            <StatusBadge status="Returned" />
                          ) : item.isOverdue ? (
                            <StatusBadge status="Overdue" />
                          ) : (
                            <StatusBadge status={item.copyStatus} />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="tabular-nums">
                            Due: <strong className="text-foreground">{formatDateMY(item.dueDate)}</strong>
                            {item.returnDate
                              ? ` · Returned: ${formatDateMY(item.returnDate)}`
                              : ""}
                          </span>
                          {item.fineId ? (
                            <span className="font-semibold text-destructive tabular-nums">
                              Fine #{item.fineId}: {formatRM(item.fineAmount)} ({item.finePaymentStatus})
                            </span>
                          ) : item.isOverdue ? (
                            <span className="font-semibold text-destructive tabular-nums">
                              {item.overdueDays}d overdue · {formatRM(calculateFineAmount(item.overdueDays))}
                            </span>
                          ) : null}
                        </div>

                        {selectedBorrowing.borrowingStatus === "Approved" &&
                        !item.returnDate ? (
                          <Button
                            size="sm"
                            variant={item.isOverdue ? "destructive" : "default"}
                            className="w-full"
                            onClick={() =>
                              promptReturn(item, selectedBorrowing.memberName)
                            }
                          >
                            <ArrowUUpLeftIcon className="size-3.5" weight="bold" />
                            {item.isOverdue
                              ? `Record Late Return & Issue ${formatRM(calculateFineAmount(item.overdueDays))} Fine`
                              : "Record Book Return"}
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null)
        }}
        title={confirmAction?.title ?? "Confirm action"}
        description={confirmAction?.description ?? ""}
        confirmLabel="Confirm"
        destructive={confirmAction?.destructive}
        loading={actionPending}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
