"use client"

import * as React from "react"
import { toast } from "sonner"
import { FloppyDiskIcon, KeyIcon } from "@phosphor-icons/react"
import {
  changePasswordAction,
  updateProfileAction,
} from "@/features/auth/actions/auth.actions"
import type { SessionUser } from "@/features/auth/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { StatusBadge } from "@/components/shared/status-badge"

interface ProfileFormsProps {
  user: SessionUser
}

export function ProfileForms({ user }: ProfileFormsProps) {
  const [fullName, setFullName] = React.useState(user.fullName)
  const [contactNumber, setContactNumber] = React.useState(user.contactNumber)
  const [profilePending, setProfilePending] = React.useState(false)
  const [profileErrors, setProfileErrors] = React.useState<Record<string, string[]>>({})

  const [passwords, setPasswords] = React.useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [pwdPending, setPwdPending] = React.useState(false)
  const [pwdErrors, setPwdErrors] = React.useState<Record<string, string[]>>({})

  async function handleProfileSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileErrors({})
    setProfilePending(true)
    try {
      const result = await updateProfileAction({ fullName, contactNumber })
      if (!result.ok) {
        toast.error(result.error)
        if (result.fieldErrors) setProfileErrors(result.fieldErrors)
        return
      }
      toast.success(result.message ?? "Profile saved.")
    } catch {
      toast.error("Unable to update profile. Please try again.")
    } finally {
      setProfilePending(false)
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPwdErrors({})
    setPwdPending(true)
    try {
      const result = await changePasswordAction(passwords)
      if (!result.ok) {
        toast.error(result.error)
        if (result.fieldErrors) setPwdErrors(result.fieldErrors)
        return
      }
      toast.success(result.message ?? "Password changed.")
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" })
    } catch {
      toast.error("Unable to update password. Please try again.")
    } finally {
      setPwdPending(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>
                Keep your name and contact number up to date for library notices.
              </CardDescription>
            </div>
            <StatusBadge status={user.role} />
          </div>
        </CardHeader>
        <form onSubmit={handleProfileSubmit}>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="prof-email">Email Address (Read-only)</Label>
              <Input id="prof-email" value={user.email} disabled className="font-mono" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-name">Full Name</Label>
              <Input
                id="prof-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              {profileErrors.fullName?.[0] ? (
                <p className="text-[11px] text-destructive">{profileErrors.fullName[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-contact">Contact Number</Label>
              <Input
                id="prof-contact"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
              />
              {profileErrors.contactNumber?.[0] ? (
                <p className="text-[11px] text-destructive">
                  {profileErrors.contactNumber[0]}
                </p>
              ) : null}
            </div>

            <Button type="submit" disabled={profilePending}>
              {profilePending ? <Spinner className="size-4" /> : <FloppyDiskIcon className="size-4" />}
              Save Changes
            </Button>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            Passwords are securely hashed with bcryptjs before saving to MySQL.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handlePasswordSubmit}>
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="pwd-current">Current Password</Label>
              <Input
                id="pwd-current"
                type="password"
                required
                value={passwords.currentPassword}
                onChange={(event) =>
                  setPasswords((previous) => ({
                    ...previous,
                    currentPassword: event.target.value,
                  }))
                }
              />
              {pwdErrors.currentPassword?.[0] ? (
                <p className="text-[11px] text-destructive">
                  {pwdErrors.currentPassword[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pwd-new">New Password</Label>
              <Input
                id="pwd-new"
                type="password"
                required
                value={passwords.newPassword}
                onChange={(event) =>
                  setPasswords((previous) => ({
                    ...previous,
                    newPassword: event.target.value,
                  }))
                }
              />
              {pwdErrors.newPassword?.[0] ? (
                <p className="text-[11px] text-destructive">{pwdErrors.newPassword[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pwd-confirm">Confirm New Password</Label>
              <Input
                id="pwd-confirm"
                type="password"
                required
                value={passwords.confirmPassword}
                onChange={(event) =>
                  setPasswords((previous) => ({
                    ...previous,
                    confirmPassword: event.target.value,
                  }))
                }
              />
              {pwdErrors.confirmPassword?.[0] ? (
                <p className="text-[11px] text-destructive">
                  {pwdErrors.confirmPassword[0]}
                </p>
              ) : null}
            </div>

            <Button type="submit" variant="secondary" disabled={pwdPending}>
              {pwdPending ? <Spinner className="size-4" /> : <KeyIcon className="size-4" />}
              Update Password
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  )
}
