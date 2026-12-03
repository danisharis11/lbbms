import {
  WarningCircleIcon,
  CheckCircleIcon,
  BookBookmarkIcon,
} from "@phosphor-icons/react/dist/ssr"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { formatRM, MAX_BORROWING_LIMIT } from "@/lib/format"

export interface MemberEligibility {
  activeBorrowedCount: number
  pendingRequestCount: number
  usedQuota: number
  remainingQuota: number
  overdueCount: number
  unpaidFineCount: number
  unpaidFineTotal: number
  isBlocked: boolean
  blockReasons: string[]
}

interface QuotaMeterProps {
  eligibility: MemberEligibility
  cartCount?: number
}

export function QuotaMeter({ eligibility, cartCount = 0 }: QuotaMeterProps) {
  const projectedUsed = Math.min(
    MAX_BORROWING_LIMIT,
    eligibility.usedQuota + cartCount
  )
  const percent = Math.round((projectedUsed / MAX_BORROWING_LIMIT) * 100)

  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookBookmarkIcon className="size-4 text-primary" weight="duotone" />
            <span className="text-xs font-semibold text-foreground">
              Borrowing Quota (Rule 1: Max {MAX_BORROWING_LIMIT} Copies)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="font-semibold text-foreground">
              {eligibility.usedQuota} / {MAX_BORROWING_LIMIT} used
            </span>
            {cartCount > 0 ? (
              <span className="font-medium text-primary">
                (+{cartCount} in cart)
              </span>
            ) : null}
          </div>
        </div>

        <Progress value={percent} className="gap-1" />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            Active loans:{" "}
            <strong className="text-foreground">
              {eligibility.activeBorrowedCount}
            </strong>
            {" · "}
            Pending requests:{" "}
            <strong className="text-foreground">
              {eligibility.pendingRequestCount}
            </strong>
          </span>
          {eligibility.remainingQuota > 0 && !eligibility.isBlocked ? (
            <span className="inline-flex items-center gap-1 font-medium text-success">
              <CheckCircleIcon className="size-3.5" weight="bold" />
              You can request {eligibility.remainingQuota} more copy(s)
            </span>
          ) : eligibility.remainingQuota === 0 && !eligibility.isBlocked ? (
            <span className="font-medium text-warning">
              Maximum quota reached ({MAX_BORROWING_LIMIT}/{MAX_BORROWING_LIMIT})
            </span>
          ) : null}
        </div>
      </div>

      {eligibility.isBlocked ? (
        <Alert
          variant="destructive"
          className="border-danger-border bg-danger-subtle text-danger"
        >
          <WarningCircleIcon className="size-4" weight="bold" />
          <AlertTitle className="text-xs font-semibold">
            Borrowing &amp; Extension Restricted (Business Rule 4)
          </AlertTitle>
          <AlertDescription className="text-xs text-danger/90">
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {eligibility.overdueCount > 0 ? (
                <li>
                  You currently have <strong>{eligibility.overdueCount}</strong>{" "}
                  overdue book copy(s) not yet returned.
                </li>
              ) : null}
              {eligibility.unpaidFineCount > 0 ? (
                <li>
                  You have <strong>{eligibility.unpaidFineCount}</strong> unpaid
                  fine(s) totaling{" "}
                  <strong className="tabular-nums">
                    {formatRM(eligibility.unpaidFineTotal)}
                  </strong>
                  . Please settle at the library counter.
                </li>
              ) : null}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
