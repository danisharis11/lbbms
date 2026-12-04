"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  CalendarPlusIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  XIcon,
  ArrowRightIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"
import type { ExtensionRequestRecord } from "@/features/extensions/types"
import {
  approveExtensionAction,
  rejectExtensionAction,
} from "@/features/extensions/actions/extension.actions"
import { diffDaysISO, formatDateMY } from "@/lib/format"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface AdminExtensionsManagerProps {
  requests: ExtensionRequestRecord[]
}

export function AdminExtensionsManager({ requests }: AdminExtensionsManagerProps) {
  const router = useRouter()
  const [search, setSearch] = React.useState("")
  const [confirmState, setConfirmState] = React.useState<{
    open: boolean
    action: "approve" | "reject"
    record: ExtensionRequestRecord | null
  }>({ open: false, action: "approve", record: null })
  const [submitting, setSubmitting] = React.useState(false)

  const filtered = React.useMemo(() => {
    const searchQuery = search.trim().toLowerCase()
    if (!searchQuery) return requests
    return requests.filter(
      (request) =>
        request.memberName.toLowerCase().includes(searchQuery) ||
        request.memberEmail.toLowerCase().includes(searchQuery) ||
        request.bookTitle.toLowerCase().includes(searchQuery) ||
        request.isbn.toLowerCase().includes(searchQuery) ||
        String(request.extensionId).includes(searchQuery) ||
        String(request.copyId).includes(searchQuery)
    )
  }, [requests, search])

  const pendingList = React.useMemo(
    () => filtered.filter((request) => request.approvalStatus === "Pending"),
    [filtered]
  )
  const approvedList = React.useMemo(
    () => filtered.filter((request) => request.approvalStatus === "Approved"),
    [filtered]
  )
  const rejectedList = React.useMemo(
    () => filtered.filter((request) => request.approvalStatus === "Rejected"),
    [filtered]
  )

  async function handleConfirmDecision() {
    if (!confirmState.record) return
    setSubmitting(true)
    const { action, record } = confirmState
    try {
      const result =
        action === "approve"
          ? await approveExtensionAction(record.extensionId)
          : await rejectExtensionAction(record.extensionId)

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      toast.success(result.message ?? "Extension request updated.")
      setConfirmState({ open: false, action: "approve", record: null })
      router.refresh()
    } catch {
      toast.error("Unable to process extension request. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  function renderTable(items: ExtensionRequestRecord[], emptyTitle: string, emptyDescription: string) {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={<CalendarPlusIcon className="size-6" />}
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
              <TableHead>Request</TableHead>
              <TableHead>Member</TableHead>
              <TableHead>Book &amp; Copy</TableHead>
              <TableHead>Due Date Change</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const extraDays =
                item.currentDueDate && item.approvalStatus === "Pending"
                  ? diffDaysISO(item.requestedDueDate, item.currentDueDate)
                  : null

              return (
                <TableRow key={item.extensionId}>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold">
                      #EXT-{item.extensionId}
                    </div>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {formatDateMY(item.requestDate)}
                    </div>
                  </TableCell>
                  <TableCell className="min-w-36 max-w-48 whitespace-normal">
                    <div className="leading-snug font-medium break-words text-foreground">
                      {item.memberName}
                    </div>
                    <div
                      className="truncate font-mono text-[11px] text-muted-foreground"
                      title={item.memberEmail}
                    >
                      {item.memberEmail}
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
                  <TableCell className="min-w-36 whitespace-normal">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                      {item.approvalStatus === "Approved" ? (
                        <span className="font-semibold text-success">
                          {formatDateMY(item.requestedDueDate)}
                        </span>
                      ) : (
                        <>
                          <span className="text-muted-foreground">
                            {formatDateMY(item.currentDueDate)}
                          </span>
                          <ArrowRightIcon className="size-3 shrink-0 text-muted-foreground" />
                          <span className="font-semibold text-foreground">
                            {formatDateMY(item.requestedDueDate)}
                          </span>
                        </>
                      )}
                      {extraDays !== null && extraDays > 0 ? (
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                          +{extraDays}d
                        </Badge>
                      ) : null}
                    </div>
                    {item.returnDate ? (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        Returned {formatDateMY(item.returnDate)}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <StatusBadge status={item.approvalStatus} />
                    {item.adminName ? (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        By {item.adminName}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-normal text-right">
                    {item.approvalStatus === "Pending" ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="xs"
                          onClick={() =>
                            setConfirmState({ open: true, action: "approve", record: item })
                          }
                        >
                          <CheckIcon className="size-3.5" weight="bold" />
                          Approve
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setConfirmState({ open: true, action: "reject", record: item })
                          }
                        >
                          <XIcon className="size-3.5" weight="bold" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Processed</span>
                    )}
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
          <h1 className="text-2xl font-bold tracking-tight">Extension Requests</h1>
          <p className="text-sm text-muted-foreground">
            Review member due-date extension requests (up to +7 days). Approving automatically updates{" "}
            <code className="font-mono text-xs">BORROWING_DETAIL.Due_Date</code>.
          </p>
        </div>
        <div className="relative w-full shrink-0 sm:w-64 lg:w-72">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member, book, or copy..."
            className="pl-8"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Review</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{pendingList.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Awaiting librarian approval or rejection
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Approved Extensions</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-success">
              {approvedList.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Due date extended atomically in database
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rejected Requests</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-muted-foreground">
              {rejectedList.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Original due date kept unchanged
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pendingList.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({approvedList.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejectedList.length})</TabsTrigger>
          <TabsTrigger value="all">All ({filtered.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {renderTable(
            pendingList,
            "No pending extension requests",
            "All member extension requests have been reviewed."
          )}
        </TabsContent>
        <TabsContent value="approved">
          {renderTable(
            approvedList,
            "No approved extensions yet",
            "Approved extension requests will appear here with the reviewer record."
          )}
        </TabsContent>
        <TabsContent value="rejected">
          {renderTable(
            rejectedList,
            "No rejected extensions",
            "Rejected extension requests will be logged here."
          )}
        </TabsContent>
        <TabsContent value="all">
          {renderTable(
            filtered,
            "No matching extension requests",
            "Try adjusting your search query."
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmState.open}
        onOpenChange={(open) => setConfirmState((prev) => ({ ...prev, open }))}
        title={
          confirmState.action === "approve"
            ? `Approve Extension #EXT-${confirmState.record?.extensionId ?? ""}?`
            : `Reject Extension #EXT-${confirmState.record?.extensionId ?? ""}?`
        }
        description={
          confirmState.action === "approve"
            ? `This will update the due date for "${confirmState.record?.bookTitle ?? ""}" (Copy #${confirmState.record?.copyId ?? ""}) from ${formatDateMY(confirmState.record?.currentDueDate)} to ${formatDateMY(confirmState.record?.requestedDueDate)} if the member remains eligible under Business Rule 4.`
            : `This will reject ${confirmState.record?.memberName ?? "the member"}'s extension request and retain the original due date (${formatDateMY(confirmState.record?.currentDueDate)}).`
        }
        confirmLabel={confirmState.action === "approve" ? "Approve & Update Due Date" : "Reject Request"}
        destructive={confirmState.action === "reject"}
        loading={submitting}
        onConfirm={handleConfirmDecision}
      />
    </div>
  )
}
