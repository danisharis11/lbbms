"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BooksIcon,
  SquaresFourIcon,
  ClipboardTextIcon,
  CalendarPlusIcon,
  CurrencyCircleDollarIcon,
  ChartBarIcon,
  SignOutIcon,
  ArrowSquareOutIcon,
  UserCircleIcon,
} from "@phosphor-icons/react"
import type { SessionUser } from "@/features/auth/types"
import { logoutAction } from "@/features/auth/actions/auth.actions"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { Button } from "@/components/ui/button"

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", Icon: SquaresFourIcon, exact: true },
  { href: "/admin/books", label: "Books & Copies", Icon: BooksIcon, exact: false },
  { href: "/admin/borrowings", label: "Borrowings & Returns", Icon: ClipboardTextIcon, exact: false },
  { href: "/admin/extensions", label: "Extension Requests", Icon: CalendarPlusIcon, exact: false },
  { href: "/admin/fines", label: "Fines & Notices", Icon: CurrencyCircleDollarIcon, exact: false },
  { href: "/admin/reports", label: "Summary Reports", Icon: ChartBarIcon, exact: false },
]

function getBreadcrumbLabel(pathname: string): string {
  const found = ADMIN_NAV.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  )
  return found?.label ?? "Dashboard"
}

interface AdminShellProps {
  user: SessionUser
  children: React.ReactNode
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname()
  const pageTitle = getBreadcrumbLabel(pathname)

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b px-3 py-3">
          <Link href="/admin" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <BooksIcon className="size-4" weight="bold" />
            </div>
            <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
              <div className="truncate text-sm font-bold tracking-tight">LBBMS Admin</div>
              <div className="truncate text-[10px] text-muted-foreground">
                BIT20803 · Group 5
              </div>
            </div>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Library Operations</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {ADMIN_NAV.map(({ href, label, Icon, exact }) => {
                  const isActive = exact
                    ? pathname === href
                    : pathname === href || pathname.startsWith(`${href}/`)
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        render={<Link href={href} />}
                        isActive={isActive}
                        tooltip={label}
                      >
                        <Icon className="size-4" weight={isActive ? "fill" : "regular"} />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Shortcuts</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/catalog" />}
                    tooltip="Member Catalog View"
                  >
                    <ArrowSquareOutIcon className="size-4" />
                    <span>Member Catalog</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/profile" />}
                    tooltip="My Profile"
                  >
                    <UserCircleIcon className="size-4" />
                    <span>My Profile</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t p-3">
          <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center">
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-xs font-semibold text-foreground">{user.fullName}</p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">{user.email}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => void logoutAction()}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <SignOutIcon className="size-4 text-destructive" />
            </Button>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 overflow-x-clip">
        <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b bg-card/90 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ml-1 shrink-0" />
            <Separator orientation="vertical" className="mr-1 h-4 shrink-0" />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem className="hidden shrink-0 sm:block">
                  <BreadcrumbLink render={<Link href="/admin" />}>
                    Library Admin
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {pathname !== "/admin" ? (
                  <>
                    <BreadcrumbSeparator className="hidden shrink-0 sm:block" />
                    <BreadcrumbItem className="min-w-0">
                      <BreadcrumbPage className="truncate">{pageTitle}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : (
                  <>
                    <BreadcrumbSeparator className="hidden shrink-0 sm:block" />
                    <BreadcrumbItem className="min-w-0">
                      <BreadcrumbPage className="truncate">Overview</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
          </div>
        </header>

        <div className="min-w-0 flex-1 p-4 sm:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
