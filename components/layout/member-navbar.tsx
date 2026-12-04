"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BooksIcon,
  BookOpenUserIcon,
  UserCircleIcon,
  SignOutIcon,
  ShieldCheckIcon,
  CaretDownIcon,
} from "@phosphor-icons/react"
import { cn } from "cn"
import type { SessionUser } from "@/features/auth/types"
import { logoutAction } from "@/features/auth/actions/auth.actions"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/shared/theme-toggle"

interface MemberNavbarProps {
  user: SessionUser
}

const NAV_ITEMS = [
  { href: "/catalog", label: "Book Catalog", shortLabel: "Catalog", Icon: BooksIcon },
  {
    href: "/my-borrowings",
    label: "My Borrowings & Fines",
    shortLabel: "Borrowings",
    Icon: BookOpenUserIcon,
  },
  { href: "/profile", label: "Profile", shortLabel: "Profile", Icon: UserCircleIcon },
]

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
}

export function MemberNavbar({ user }: MemberNavbarProps) {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <Link href="/catalog" className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <BooksIcon className="size-4" weight="bold" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-foreground">LBBMS</div>
              <div className="hidden text-[10px] text-muted-foreground sm:block">
                Library Borrowing Portal
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ href, label, Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`)
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" weight={active ? "fill" : "regular"} />
                  {label}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {user.role === "Admin" ? (
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/admin" />}
              className="hidden sm:inline-flex"
            >
              <ShieldCheckIcon className="size-3.5" weight="bold" />
              Admin Panel
            </Button>
          ) : null}

          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="sm" className="gap-2 px-2" />
              }
            >
              <Avatar className="size-6">
                <AvatarFallback className="bg-primary/15 text-[10px] font-semibold text-primary">
                  {getInitials(user.fullName)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-32 truncate text-xs font-medium sm:inline">
                {user.fullName}
              </span>
              <CaretDownIcon className="size-3 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {user.fullName}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/catalog" />}>
                <BooksIcon className="size-4" />
                Book Catalog
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/my-borrowings" />}>
                <BookOpenUserIcon className="size-4" />
                My Borrowings &amp; Fines
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/profile" />}>
                <UserCircleIcon className="size-4" />
                My Profile
              </DropdownMenuItem>
              {user.role === "Admin" ? (
                <DropdownMenuItem render={<Link href="/admin" />}>
                  <ShieldCheckIcon className="size-4" />
                  Switch to Admin Dashboard
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => void logoutAction()}
              >
                <SignOutIcon className="size-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Compact Mobile Navigation Row */}
      <nav className="flex border-t bg-card px-2 py-1 md:hidden">
        {NAV_ITEMS.map(({ href, shortLabel, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium",
                active ? "bg-primary/10 text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="size-3.5" weight={active ? "fill" : "regular"} />
              <span>{shortLabel}</span>
            </Link>
          )
        })}
      </nav>
    </header>
  )
}
