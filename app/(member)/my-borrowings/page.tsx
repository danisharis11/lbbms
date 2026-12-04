import { requireUser } from "@/features/auth/session"
import {
  getMemberBorrowings,
  getMemberEligibility,
} from "@/features/borrowing/queries/borrowing.queries"
import { getMemberExtensionRequests } from "@/features/extensions/queries/extension.queries"
import { MemberBorrowingsView } from "@/features/borrowing/components/member-borrowings-view"

export default async function MyBorrowingsPage() {
  const user = await requireUser()
  const [borrowings, extensions, eligibility] = await Promise.all([
    getMemberBorrowings(user.userId),
    getMemberExtensionRequests(user.userId),
    getMemberEligibility(user.userId),
  ])

  return (
    <MemberBorrowingsView
      borrowings={borrowings}
      extensions={extensions}
      eligibility={eligibility}
    />
  )
}
