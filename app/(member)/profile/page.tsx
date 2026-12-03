import { requireUser } from "@/features/auth/dal/session"
import { ProfileForms } from "@/features/auth/components/profile-forms"

export default async function ProfilePage() {
  const user = await requireUser()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Account Profile</h1>
        <p className="text-xs text-muted-foreground">
          Update your library member details and account password.
        </p>
      </div>
      <ProfileForms user={user} />
    </div>
  )
}
