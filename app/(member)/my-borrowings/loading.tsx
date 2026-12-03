import { Skeleton } from "@/components/ui/skeleton"

export default function MyBorrowingsLoading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
