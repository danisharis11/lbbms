import { Skeleton } from "@/components/ui/skeleton"

export default function AdminFinesLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-60" />
        <Skeleton className="h-4 w-96" />
      </div>
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-9 w-80" />
      <Skeleton className="h-72 w-full" />
    </div>
  )
}
