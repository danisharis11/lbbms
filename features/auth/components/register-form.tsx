"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { UserPlusIcon } from "@phosphor-icons/react"
import { registerAction } from "@/features/auth/actions/auth.actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"

export function RegisterForm() {
  const router = useRouter()
  const [form, setForm] = React.useState({
    fullName: "",
    email: "",
    contactNumber: "",
    password: "",
    confirmPassword: "",
  })
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({})
  const [pending, setPending] = React.useState(false)

  function updateField(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    setPending(true)

    try {
      const result = await registerAction(form)
      if (!result.ok) {
        setError(result.error)
        if (result.fieldErrors) setFieldErrors(result.fieldErrors)
        return
      }
      toast.success(result.message ?? "Registration complete.")
      router.push(result.data.redirectTo)
      router.refresh()
    } catch {
      setError("Unable to register account right now. Please try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="text-base font-semibold">Create Member Account</CardTitle>
        <CardDescription>
          Register to search books, check live copy availability, and submit borrowing requests.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-3.5 pt-4">
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="reg-name">Full Name</Label>
            <Input
              id="reg-name"
              required
              placeholder="Ahmad Danial Bin Ismail"
              value={form.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
            />
            {fieldErrors.fullName?.[0] ? (
              <p className="text-[11px] text-destructive">{fieldErrors.fullName[0]}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Email Address</Label>
            <Input
              id="reg-email"
              type="email"
              required
              placeholder="danial@student.uthm.edu.my"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
            />
            {fieldErrors.email?.[0] ? (
              <p className="text-[11px] text-destructive">{fieldErrors.email[0]}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-contact">Contact Number</Label>
            <Input
              id="reg-contact"
              required
              placeholder="012-3456789"
              value={form.contactNumber}
              onChange={(e) => updateField("contactNumber", e.target.value)}
            />
            {fieldErrors.contactNumber?.[0] ? (
              <p className="text-[11px] text-destructive">{fieldErrors.contactNumber[0]}</p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reg-password">Password</Label>
              <Input
                id="reg-password"
                type="password"
                required
                placeholder="Min. 6 chars"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
              />
              {fieldErrors.password?.[0] ? (
                <p className="text-[11px] text-destructive">{fieldErrors.password[0]}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm">Confirm Password</Label>
              <Input
                id="reg-confirm"
                type="password"
                required
                placeholder="Repeat password"
                value={form.confirmPassword}
                onChange={(e) => updateField("confirmPassword", e.target.value)}
              />
              {fieldErrors.confirmPassword?.[0] ? (
                <p className="text-[11px] text-destructive">
                  {fieldErrors.confirmPassword[0]}
                </p>
              ) : null}
            </div>
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? <Spinner className="size-4" /> : <UserPlusIcon className="size-4" />}
            Register Account
          </Button>
        </CardContent>
      </form>

      <CardFooter className="justify-between bg-muted/40 text-xs text-muted-foreground">
        <span>Already have an account?</span>
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in instead
        </Link>
      </CardFooter>
    </Card>
  )
}
