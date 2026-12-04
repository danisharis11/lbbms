"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  MagnifyingGlassIcon,
  ShoppingBagIcon,
  PlusIcon,
  TrashIcon,
  BooksIcon,
  CheckIcon,
  PaperPlaneTiltIcon,
  XIcon,
  InfoIcon,
} from "@phosphor-icons/react"
import type { CatalogBookItem, CategoryItem } from "@/features/catalog/types"
import { submitBorrowingRequestAction } from "@/features/borrowing/actions/borrowing.actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import { BookCover } from "@/components/shared/book-cover"
import { StatusBadge } from "@/components/shared/status-badge"
import { QuotaMeter, type MemberEligibility } from "@/components/shared/quota-meter"
import { EmptyState } from "@/components/shared/empty-state"

interface CartCopy {
  copyId: number
  bookId: number
  title: string
  author: string
  categoryName: string
  isbn: string
}

interface MemberCatalogBrowserProps {
  books: CatalogBookItem[]
  categories: CategoryItem[]
  eligibility: MemberEligibility
}

export function MemberCatalogBrowser({
  books,
  categories,
  eligibility,
}: MemberCatalogBrowserProps) {
  const router = useRouter()
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [availabilityFilter, setAvailabilityFilter] = React.useState("all")
  const [cart, setCart] = React.useState<CartCopy[]>([])
  const [cartOpen, setCartOpen] = React.useState(false)
  const [inspectBookId, setInspectBookId] = React.useState<number | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  const inspectBook = React.useMemo(
    () => books.find((book) => book.bookId === inspectBookId) ?? null,
    [books, inspectBookId]
  )

  const maxAddable = eligibility.isBlocked ? 0 : eligibility.remainingQuota

  const filteredBooks = React.useMemo(() => {
    const searchQuery = search.trim().toLowerCase()
    return books.filter((book) => {
      const matchCategory =
        categoryFilter === "all" || String(book.categoryId) === categoryFilter
      const matchAvailability =
        availabilityFilter === "all" ||
        (availabilityFilter === "available" && book.availableCopies > 0) ||
        (availabilityFilter === "borrowed" && book.availableCopies === 0)
      const matchQuery =
        !searchQuery ||
        book.title.toLowerCase().includes(searchQuery) ||
        book.author.toLowerCase().includes(searchQuery) ||
        book.isbn.toLowerCase().includes(searchQuery) ||
        book.publisher.toLowerCase().includes(searchQuery) ||
        book.categoryName.toLowerCase().includes(searchQuery)
      return matchCategory && matchAvailability && matchQuery
    })
  }, [books, search, categoryFilter, availabilityFilter])

  const cartCopyIds = React.useMemo(
    () => new Set(cart.map((item) => item.copyId)),
    [cart]
  )

  function handleAddCopy(book: CatalogBookItem, specificCopyId?: number) {
    if (eligibility.isBlocked) {
      toast.error(eligibility.blockReasons[0] ?? "Your account is currently blocked from borrowing.")
      return
    }
    if (cart.length >= maxAddable) {
      toast.error(
        maxAddable === 0
          ? "Maximum borrowing limit of 3 book copies reached."
          : `You can only add ${maxAddable} more copy(s) within your 3-book limit.`
      )
      return
    }

    const availableCopy = specificCopyId
      ? book.copies.find(
          (copy) =>
            copy.copyId === specificCopyId &&
            copy.availabilityStatus === "Available" &&
            !cartCopyIds.has(copy.copyId)
        )
      : book.copies.find(
          (copy) =>
            copy.availabilityStatus === "Available" && !cartCopyIds.has(copy.copyId)
        )

    if (!availableCopy) {
      toast.error("No additional available physical copy for this title.")
      return
    }

    setCart((prev) => [
      ...prev,
      {
        copyId: availableCopy.copyId,
        bookId: book.bookId,
        title: book.title,
        author: book.author,
        categoryName: book.categoryName,
        isbn: book.isbn,
      },
    ])
    toast.success(`Added "${book.title}" (Copy #${availableCopy.copyId}) to your borrowing cart.`)
  }

  function handleRemoveFromCart(copyId: number) {
    setCart((prev) => prev.filter((item) => item.copyId !== copyId))
  }

  async function handleSubmitBorrowing() {
    if (cart.length === 0) return
    setSubmitting(true)
    try {
      const result = await submitBorrowingRequestAction({
        copyIds: cart.map((item) => item.copyId),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? "Borrowing request submitted!")
      setCart([])
      setCartOpen(false)
      router.push("/my-borrowings")
      router.refresh()
    } catch {
      toast.error("Unable to submit borrowing request. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const hasFilters =
    search.trim().length > 0 ||
    categoryFilter !== "all" ||
    availabilityFilter !== "all"

  return (
    <div className="space-y-6">
      {/* Search Hero Banner */}
      <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Library Book Catalog
            </h1>
            <p className="text-xs text-muted-foreground">
              Search books, inspect live physical copy availability, and request up to 3 copies in a single borrowing transaction.
            </p>
          </div>

          <Sheet open={cartOpen} onOpenChange={setCartOpen}>
            <SheetTrigger
              render={
                <Button size="lg" className="gap-2">
                  <ShoppingBagIcon className="size-4" weight="bold" />
                  <span>Borrowing Cart</span>
                  <Badge
                    variant="secondary"
                    className="ml-0.5 bg-primary-foreground/20 text-primary-foreground tabular-nums"
                  >
                    {cart.length} / {maxAddable}
                  </Badge>
                </Button>
              }
            />
            <SheetContent className="sm:max-w-md">
              <SheetHeader className="border-b">
                <SheetTitle>Borrowing Request Cart</SheetTitle>
                <SheetDescription>
                  Submit up to {maxAddable} available physical copy(s). Admin approval sets a 14-day due date.
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                {cart.length === 0 ? (
                  <EmptyState
                    icon={<ShoppingBagIcon className="size-5" />}
                    title="Your borrowing cart is empty"
                    description="Browse the catalog and click Add Copy on any available book to prepare your borrowing request."
                  />
                ) : (
                  <div className="divide-y rounded-lg border">
                    {cart.map((item) => (
                      <div
                        key={item.copyId}
                        className="flex items-start justify-between gap-3 p-3"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <BookCover
                            title={item.title}
                            author={item.author}
                            categoryName={item.categoryName}
                            compact
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="line-clamp-2 text-xs font-semibold text-foreground">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {item.author}
                            </p>
                            <p className="font-mono text-[11px] text-primary tabular-nums">
                              Copy #{item.copyId}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => handleRemoveFromCart(item.copyId)}
                          title="Remove copy"
                        >
                          <TrashIcon className="size-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <SheetFooter className="border-t bg-muted/30">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Selected physical copies</span>
                  <strong className="text-foreground tabular-nums">
                    {cart.length} copy(s)
                  </strong>
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  disabled={cart.length === 0 || submitting || eligibility.isBlocked}
                  onClick={() => void handleSubmitBorrowing()}
                >
                  {submitting ? (
                    <Spinner className="size-4" />
                  ) : (
                    <PaperPlaneTiltIcon className="size-4" weight="bold" />
                  )}
                  Submit Borrowing Request
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>

        {/* Search & Faceted Filters */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 md:grid-cols-[1fr_200px_170px]">
          <div className="relative min-w-0 sm:col-span-2 md:col-span-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search title, author, publisher, or ISBN..."
              className="h-9 pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select
            value={categoryFilter}
            onValueChange={(value) => setCategoryFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full data-[size=default]:h-9">
              <SelectValue>
                {categoryFilter === "all"
                  ? "All Categories"
                  : (categories.find(
                      (category) => String(category.categoryId) === categoryFilter
                    )?.categoryName ?? "All Categories")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.categoryId} value={String(category.categoryId)}>
                  {category.categoryName} ({category.bookCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={availabilityFilter}
            onValueChange={(value) => setAvailabilityFilter(value ?? "all")}
          >
            <SelectTrigger className="w-full data-[size=default]:h-9">
              <SelectValue>
                {availabilityFilter === "available"
                  ? "Available Only"
                  : availabilityFilter === "borrowed"
                    ? "All Copies Borrowed"
                    : "All Statuses"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="available">Available Only</SelectItem>
              <SelectItem value="borrowed">All Copies Borrowed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Active Filter Chips */}
        {hasFilters ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              Showing <strong className="text-foreground">{filteredBooks.length}</strong> of{" "}
              {books.length} books
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setSearch("")
                setCategoryFilter("all")
                setAvailabilityFilter("all")
              }}
            >
              <XIcon className="size-3" />
              Reset Filters
            </Button>
          </div>
        ) : null}
      </section>

      {/* Member Quota & Eligibility Meter */}
      <QuotaMeter eligibility={eligibility} cartCount={cart.length} />

      {/* Book Cards Grid */}
      {filteredBooks.length === 0 ? (
        <EmptyState
          icon={<BooksIcon className="size-5" />}
          title="No books match your search"
          description="Try a different title, author, or ISBN, or reset your active category and availability filters."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("")
                setCategoryFilter("all")
                setAvailabilityFilter("all")
              }}
            >
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredBooks.map((book) => {
            const inCartForBook = cart.filter((item) => item.bookId === book.bookId)
            const remainingAvailForBook = book.copies.filter(
              (copy) =>
                copy.availabilityStatus === "Available" && !cartCopyIds.has(copy.copyId)
            )
            const canAdd =
              remainingAvailForBook.length > 0 &&
              !eligibility.isBlocked &&
              cart.length < maxAddable

            return (
              <Card key={book.bookId} className="flex flex-col justify-between pt-0">
                <div>
                  <BookCover
                    title={book.title}
                    author={book.author}
                    categoryName={book.categoryName}
                    isbn={book.isbn}
                  />
                  <CardContent className="space-y-2.5 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge
                        status={book.availableCopies > 0 ? "Available" : "Borrowed"}
                        customLabel={
                          book.availableCopies > 0
                            ? `${book.availableCopies} of ${book.totalCopies} available`
                            : "All copies borrowed"
                        }
                      />
                      {inCartForBook.length > 0 ? (
                        <Badge variant="secondary" className="text-[10px] text-primary">
                          <CheckIcon className="size-3" weight="bold" />
                          {inCartForBook.length} in cart
                        </Badge>
                      ) : null}
                    </div>

                    <div className="space-y-0.5 text-[11px] text-muted-foreground">
                      <p className="truncate">
                        <span className="text-foreground/70">Publisher:</span> {book.publisher}
                      </p>
                      <p className="font-mono tabular-nums">ISBN: {book.isbn}</p>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="flex-wrap gap-2 bg-transparent">
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setInspectBookId(book.bookId)}
                  >
                    <InfoIcon className="size-3.5" />
                    Copies
                  </Button>
                  <Button
                    size="sm"
                    className="min-w-28 flex-1"
                    disabled={!canAdd}
                    onClick={() => handleAddCopy(book)}
                  >
                    <PlusIcon className="size-3.5" weight="bold" />
                    {book.availableCopies === 0
                      ? "Unavailable"
                      : remainingAvailForBook.length === 0
                        ? "All Added"
                        : "Add to Cart"}
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      {/* Book Copy Inspector Dialog */}
      <Dialog
        open={Boolean(inspectBook)}
        onOpenChange={(open) => {
          if (!open) setInspectBookId(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          {inspectBook ? (
            <>
              <DialogHeader>
                <DialogTitle>{inspectBook.title}</DialogTitle>
                <DialogDescription>
                  {inspectBook.author} · {inspectBook.publisher} · ISBN{" "}
                  <span className="font-mono">{inspectBook.isbn}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  Physical Copies ({inspectBook.availableCopies}/{inspectBook.totalCopies} available)
                </p>
                <div className="max-h-60 divide-y overflow-y-auto rounded-lg border">
                  {inspectBook.copies.map((copy) => {
                    const inCart = cartCopyIds.has(copy.copyId)
                    return (
                      <div
                        key={copy.copyId}
                        className="flex items-center justify-between px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            Copy #{copy.copyId}
                          </span>
                          <StatusBadge status={copy.availabilityStatus} />
                        </div>

                        {inCart ? (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => handleRemoveFromCart(copy.copyId)}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            disabled={
                              copy.availabilityStatus !== "Available" ||
                              eligibility.isBlocked ||
                              cart.length >= maxAddable
                            }
                            onClick={() => handleAddCopy(inspectBook, copy.copyId)}
                          >
                            <PlusIcon className="size-3" />
                            Select
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
