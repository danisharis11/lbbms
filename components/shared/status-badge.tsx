import {
  CheckCircleIcon,
  ClockIcon,
  ProhibitIcon,
  WarningCircleIcon,
  BookOpenIcon,
  CurrencyCircleDollarIcon,
  ShieldCheckIcon,
  UserIcon,
  XCircleIcon,
  ArrowUUpLeftIcon,
} from "@phosphor-icons/react/dist/ssr"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"

export type StatusKind =
  | "Available"
  | "Borrowed"
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Cancelled"
  | "Returned"
  | "Overdue"
  | "Unpaid"
  | "Paid"
  | "Admin"
  | "User"

const STATUS_CONFIG: Record<
  StatusKind,
  {
    label: string
    className: string
    Icon: React.ComponentType<{
      className?: string
      weight?: "bold" | "duotone" | "fill" | "regular"
    }>
  }
> = {
  Available: {
    label: "Available",
    className: "border-success-border bg-success-subtle text-success",
    Icon: CheckCircleIcon,
  },
  Borrowed: {
    label: "Borrowed",
    className: "border-neutral-border bg-neutral-subtle text-neutral",
    Icon: BookOpenIcon,
  },
  Pending: {
    label: "Pending",
    className: "border-warning-border bg-warning-subtle text-warning",
    Icon: ClockIcon,
  },
  Approved: {
    label: "Approved",
    className: "border-info-border bg-info-subtle text-info",
    Icon: CheckCircleIcon,
  },
  Rejected: {
    label: "Rejected",
    className: "border-danger-border bg-danger-subtle text-danger",
    Icon: XCircleIcon,
  },
  Cancelled: {
    label: "Cancelled",
    className: "border-neutral-border bg-muted text-muted-foreground",
    Icon: ProhibitIcon,
  },
  Returned: {
    label: "Returned",
    className: "border-success-border bg-success-subtle text-success",
    Icon: ArrowUUpLeftIcon,
  },
  Overdue: {
    label: "Overdue",
    className: "border-danger-border bg-danger-subtle text-danger font-semibold",
    Icon: WarningCircleIcon,
  },
  Unpaid: {
    label: "Unpaid",
    className: "border-danger-border bg-danger-subtle text-danger font-semibold",
    Icon: CurrencyCircleDollarIcon,
  },
  Paid: {
    label: "Paid",
    className: "border-success-border bg-success-subtle text-success",
    Icon: CheckCircleIcon,
  },
  Admin: {
    label: "Administrator",
    className: "border-info-border bg-info-subtle text-info",
    Icon: ShieldCheckIcon,
  },
  User: {
    label: "Member",
    className: "border-neutral-border bg-neutral-subtle text-neutral",
    Icon: UserIcon,
  },
}

interface StatusBadgeProps {
  status: string
  className?: string
  customLabel?: string
}

export function StatusBadge({
  status,
  className,
  customLabel,
}: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status as StatusKind] ?? {
    label: status,
    className: "border-border bg-muted text-muted-foreground",
    Icon: ClockIcon,
  }
  const { Icon } = cfg

  return (
    <Badge
      variant="outline"
      className={cn("gap-1 px-2.5 py-0.5 text-[11px] leading-tight", cfg.className, className)}
    >
      <Icon className="size-3 shrink-0" weight="bold" />
      <span>{customLabel ?? cfg.label}</span>
    </Badge>
  )
}
