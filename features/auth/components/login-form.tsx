"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  SignInIcon,
  EnvelopeSimpleIcon,
  LockSimpleIcon,
  StudentIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react"
import { loginAction } from "@/features/auth/actions/auth.actions"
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

const DEMO_ACCOUNTS = [
  {
    label: "Admin (Librarian)",
    email: "admin@uthm.edu.my",
    password: "admin123",
    note: "Full management dashboard",
    isAdmin: true,
  },
] as const

interface LoginFormProps {
  nextPath?: string
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({})
  const [pending, setPending] = React.useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    setPending(true)

    try {
      const result = await loginAction({ email, password })
      if (!result.ok) {
        setError(result.error)
        if (result.fieldErrors) setFieldErrors(result.fieldErrors)
        return
      }
      toast.success(result.message ?? "Signed in successfully.")
      const isAdminAccount = result.data.redirectTo === "/admin"
      const targetPath =
        nextPath &&
        nextPath.startsWith("/") &&
        !nextPath.startsWith("//") &&
        (!nextPath.startsWith("/admin") || isAdminAccount)
          ? nextPath
          : result.data.redirectTo
      router.push(targetPath)
      router.refresh()
    } catch {
      setError("Unable to sign in right now. Please try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">Sign in to LBBMS</CardTitle>
          <CardDescription>
            Enter your registered library email and password to continue.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4">
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email Address</Label>
              <div className="relative">
                <EnvelopeSimpleIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="student@uthm.edu.my"
                  className="pl-8"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {fieldErrors.email?.[0] ? (
                <p className="text-[11px] text-destructive">{fieldErrors.email[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <LockSimpleIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className="pl-8"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {fieldErrors.password?.[0] ? (
                <p className="text-[11px] text-destructive">{fieldErrors.password[0]}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={pending}>
              {pending ? <Spinner className="size-4" /> : <SignInIcon className="size-4" />}
              Sign In
            </Button>
          </CardContent>
        </form>

        <CardFooter className="justify-between bg-muted/40 text-xs text-muted-foreground">
          <span>New library member?</span>
          <Link
            href="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </CardFooter>
      </Card>

      {/* Quick Demo Fill Panel for BIT20803 Presentation */}
      {/* <Card size="sm" className="bg-muted/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Demo Accounts (Quick Fill)
          </CardTitle>
          <CardDescription>
            Click any seeded profile from <code className="font-mono">seed.sql</code> to populate login credentials.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email)
                setPassword(acc.password)
                setError(null)
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-2 text-left transition-colors hover:border-primary/50 hover:bg-accent/50"
            >
              <div className="flex min-w-0 items-center gap-2">
                {acc.isAdmin ? (
                  <ShieldCheckIcon className="size-4 shrink-0 text-primary" weight="duotone" />
                ) : (
                  <StudentIcon className="size-4 shrink-0 text-muted-foreground" weight="duotone" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-foreground">{acc.label}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{acc.note}</div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-muted-foreground">Fill</span>
            </button>
          ))}
        </CardContent>
      </Card> */}
    </div>
  )
}
