import { Skeleton } from "@/components/ui/skeleton"

export default function AdminBorrowingsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-60" />
        <Skeleton className="h-3.5 w-96" />
      </div>
      <Skeleton className="h-9 w-80" />
      <Skeleton className="h-80 w-full" />
    </div>
  )
}
