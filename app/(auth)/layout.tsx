import Link from "next/link"
import { BooksIcon } from "@phosphor-icons/react/dist/ssr"
import { ThemeToggle } from "@/components/shared/theme-toggle"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <BooksIcon className="size-4" weight="bold" />
            </div>
            <span className="text-sm font-bold tracking-tight">LBBMS</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-6 sm:py-8">
        {children}
      </main>
    </div>
  )
}
