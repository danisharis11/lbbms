"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  PlusIcon,
  PencilSimpleIcon,
  TrashIcon,
  BooksIcon,
  TagIcon,
  MagnifyingGlassIcon,
  CopyIcon,
  StackPlusIcon,
} from "@phosphor-icons/react"
import type { CatalogBookItem, CategoryItem } from "@/features/catalog/types"
import {
  addCopiesAction,
  createBookAction,
  createCategoryAction,
  deleteBookAction,
  deleteCategoryAction,
  deleteCopyAction,
  updateBookAction,
  updateCategoryAction,
} from "@/features/catalog/actions/catalog.actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Card, CardContent } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { StatusBadge } from "@/components/shared/status-badge"
import { BookCover } from "@/components/shared/book-cover"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState } from "@/components/shared/empty-state"

interface AdminCatalogManagerProps {
  books: CatalogBookItem[]
  categories: CategoryItem[]
}

export function AdminCatalogManager({
  books,
  categories,
}: AdminCatalogManagerProps) {
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")

  // Book Dialog State
  const [bookDialogOpen, setBookDialogOpen] = React.useState(false)
  const [editingBook, setEditingBook] = React.useState<CatalogBookItem | null>(null)
  const [bookForm, setBookForm] = React.useState({
    categoryId: categories[0]?.categoryId ? String(categories[0].categoryId) : "",
    title: "",
    author: "",
    publisher: "",
    isbn: "",
    initialCopies: "2",
  })
  const [bookPending, setBookPending] = React.useState(false)

  // Copies Drawer State
  const [activeBookId, setActiveBookId] = React.useState<number | null>(null)
  const [addCopyCount, setAddCopyCount] = React.useState("1")
  const [copyPending, setCopyPending] = React.useState(false)

  // Category Dialog State
  const [catDialogOpen, setCatDialogOpen] = React.useState(false)
  const [editingCat, setEditingCat] = React.useState<CategoryItem | null>(null)
  const [catName, setCatName] = React.useState("")
  const [catPending, setCatPending] = React.useState(false)

  // Confirm Delete State
  const [confirmTarget, setConfirmTarget] = React.useState<{
    kind: "book" | "copy" | "category"
    id: number
    label: string
  } | null>(null)
  const [deletePending, setDeletePending] = React.useState(false)

  const activeBook = React.useMemo(
    () => books.find((book) => book.bookId === activeBookId) ?? null,
    [books, activeBookId]
  )

  const filteredBooks = React.useMemo(() => {
    const searchQuery = search.trim().toLowerCase()
    return books.filter((book) => {
      const matchCategory =
        categoryFilter === "all" || String(book.categoryId) === categoryFilter
      const matchText =
        !searchQuery ||
        book.title.toLowerCase().includes(searchQuery) ||
        book.author.toLowerCase().includes(searchQuery) ||
        book.isbn.toLowerCase().includes(searchQuery) ||
        book.publisher.toLowerCase().includes(searchQuery)
      return matchCategory && matchText
    })
  }, [books, search, categoryFilter])

  function openNewBookDialog() {
    setEditingBook(null)
    setBookForm({
      categoryId: categories[0]?.categoryId ? String(categories[0].categoryId) : "",
      title: "",
      author: "",
      publisher: "",
      isbn: "",
      initialCopies: "2",
    })
    setBookDialogOpen(true)
  }

  function openEditBookDialog(book: CatalogBookItem) {
    setEditingBook(book)
    setBookForm({
      categoryId: String(book.categoryId),
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      isbn: book.isbn,
      initialCopies: "1",
    })
    setBookDialogOpen(true)
  }

  function firstFieldError(fieldErrors?: Record<string, string[]>): string | null {
    if (!fieldErrors) return null
    for (const messages of Object.values(fieldErrors)) {
      if (messages && messages.length > 0) return messages[0]
    }
    return null
  }

  async function handleSaveBook(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBookPending(true)
    try {
      if (editingBook) {
        const result = await updateBookAction({
          bookId: editingBook.bookId,
          categoryId: Number(bookForm.categoryId),
          title: bookForm.title,
          author: bookForm.author,
          publisher: bookForm.publisher,
          isbn: bookForm.isbn,
        })
        if (!result.ok) {
          toast.error(firstFieldError(result.fieldErrors) ?? result.error)
          return
        }
        toast.success(result.message ?? "Book updated.")
      } else {
        const result = await createBookAction({
          categoryId: Number(bookForm.categoryId),
          title: bookForm.title,
          author: bookForm.author,
          publisher: bookForm.publisher,
          isbn: bookForm.isbn,
          initialCopies: Number(bookForm.initialCopies),
        })
        if (!result.ok) {
          toast.error(firstFieldError(result.fieldErrors) ?? result.error)
          return
        }
        toast.success(result.message ?? "Book created.")
      }
      setBookDialogOpen(false)
    } catch {
      toast.error("Unable to save book. Please try again.")
    } finally {
      setBookPending(false)
    }
  }

  async function handleAddCopies(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeBook) return
    setCopyPending(true)
    try {
      const result = await addCopiesAction({
        bookId: activeBook.bookId,
        count: Number(addCopyCount),
      })
      if (!result.ok) {
        toast.error(firstFieldError(result.fieldErrors) ?? result.error)
        return
      }
      toast.success(result.message ?? "Copies added.")
      setAddCopyCount("1")
    } catch {
      toast.error("Unable to add physical copies. Please try again.")
    } finally {
      setCopyPending(false)
    }
  }

  async function handleSaveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCatPending(true)
    try {
      const result = editingCat
        ? await updateCategoryAction(editingCat.categoryId, { categoryName: catName })
        : await createCategoryAction({ categoryName: catName })
      if (!result.ok) {
        toast.error(firstFieldError(result.fieldErrors) ?? result.error)
        return
      }
      toast.success(result.message ?? "Category saved.")
      setCatDialogOpen(false)
    } catch {
      toast.error("Unable to save category. Please try again.")
    } finally {
      setCatPending(false)
    }
  }

  async function handleConfirmDelete() {
    if (!confirmTarget) return
    setDeletePending(true)
    try {
      let result
      if (confirmTarget.kind === "book") {
        result = await deleteBookAction(confirmTarget.id)
      } else if (confirmTarget.kind === "copy") {
        result = await deleteCopyAction(confirmTarget.id)
      } else {
        result = await deleteCategoryAction(confirmTarget.id)
      }

      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? "Deleted successfully.")
      if (confirmTarget.kind === "book" && activeBookId === confirmTarget.id) {
        setActiveBookId(null)
      }
      if (
        confirmTarget.kind === "category" &&
        categoryFilter === String(confirmTarget.id)
      ) {
        setCategoryFilter("all")
      }
      setConfirmTarget(null)
    } catch {
      toast.error("Unable to delete record. Please try again.")
    } finally {
      setDeletePending(false)
    }
  }

  const totalPhysicalCopies = books.reduce((sum, b) => sum + b.totalCopies, 0)
  const totalAvailableCopies = books.reduce((sum, b) => sum + b.availableCopies, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Books &amp; Physical Copies</h1>
          <p className="text-xs text-muted-foreground">
            Manage book categories, catalog titles (unique ISBN), and individual physical copies.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingCat(null)
              setCatName("")
              setCatDialogOpen(true)
            }}
          >
            <TagIcon className="size-4" />
            New Category
          </Button>
          <Button onClick={openNewBookDialog} disabled={categories.length === 0}>
            <PlusIcon className="size-4" />
            Add Book
          </Button>
        </div>
      </div>

      {/* Compact Inventory KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card size="sm">
          <CardContent className="pt-3">
            <p className="text-[11px] text-muted-foreground">Total Titles</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{books.length}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="pt-3">
            <p className="text-[11px] text-muted-foreground">Physical Copies</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{totalPhysicalCopies}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="pt-3">
            <p className="text-[11px] text-muted-foreground">Available Copies</p>
            <p className="mt-1 text-xl font-bold text-success tabular-nums">
              {totalAvailableCopies}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="pt-3">
            <p className="text-[11px] text-muted-foreground">Categories</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{categories.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="books">
        <TabsList>
          <TabsTrigger value="books">
            <BooksIcon className="size-3.5" />
            Books ({books.length})
          </TabsTrigger>
          <TabsTrigger value="categories">
            <TagIcon className="size-3.5" />
            Categories ({categories.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="books" className="space-y-4 pt-2">
          {/* Search + Category Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56">
              <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by title, author, publisher, or ISBN..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={categoryFilter}
              onValueChange={(value) => setCategoryFilter(value ?? "all")}
            >
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue>
                  {categoryFilter === "all"
                    ? "All Categories"
                    : (categories.find((category) => String(category.categoryId) === categoryFilter)
                        ?.categoryName ?? "All Categories")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.categoryId} value={String(category.categoryId)}>
                    {category.categoryName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(search || categoryFilter !== "all") ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setCategoryFilter("all")
                }}
              >
                Reset
              </Button>
            ) : null}
          </div>

          {filteredBooks.length === 0 ? (
            <EmptyState
              icon={<BooksIcon className="size-5" />}
              title="No matching books found"
              description="Try clearing your search or category filter, or add a new book to the library catalog."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("")
                    setCategoryFilter("all")
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Book Title &amp; Author</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>ISBN</TableHead>
                    <TableHead>Copies</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBooks.map((book) => (
                    <TableRow key={book.bookId}>
                      <TableCell className="min-w-52 max-w-80 whitespace-normal">
                        <div className="flex items-center gap-3">
                          <BookCover
                            title={book.title}
                            author={book.author}
                            categoryName={book.categoryName}
                            compact
                            className="hidden sm:flex"
                          />
                          <div className="min-w-0">
                            <p
                              className="line-clamp-2 leading-snug font-medium text-foreground"
                              title={book.title}
                            >
                              {book.title}
                            </p>
                            <p
                              className="line-clamp-1 text-[11px] text-muted-foreground"
                              title={`${book.author} · ${book.publisher}`}
                            >
                              {book.author} · {book.publisher}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-32 max-w-48 whitespace-normal">
                        {book.categoryName}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] tabular-nums">
                        {book.isbn}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StatusBadge
                            status={book.availableCopies > 0 ? "Available" : "Borrowed"}
                            customLabel={`${book.availableCopies} / ${book.totalCopies} avail.`}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveBookId(book.bookId)}
                          >
                            <CopyIcon className="size-3.5" />
                            Copies
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => openEditBookDialog(book)}
                            title="Edit book"
                          >
                            <PencilSimpleIcon className="size-4" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() =>
                              setConfirmTarget({
                                kind: "book",
                                id: book.bookId,
                                label: `book "${book.title}"`,
                              })
                            }
                            title="Delete book"
                          >
                            <TrashIcon className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories" className="pt-2">
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">ID</TableHead>
                  <TableHead>Category Name</TableHead>
                  <TableHead>Books Assigned</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.categoryId}>
                    <TableCell className="font-mono text-muted-foreground tabular-nums">
                      #{cat.categoryId}
                    </TableCell>
                    <TableCell className="whitespace-normal font-medium">{cat.categoryName}</TableCell>
                    <TableCell className="tabular-nums">{cat.bookCount}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingCat(cat)
                            setCatName(cat.categoryName)
                            setCatDialogOpen(true)
                          }}
                          title="Rename category"
                        >
                          <PencilSimpleIcon className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() =>
                            setConfirmTarget({
                              kind: "category",
                              id: cat.categoryId,
                              label: `category "${cat.categoryName}"`,
                            })
                          }
                          title="Delete category"
                        >
                          <TrashIcon className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Book Dialog */}
      <Dialog open={bookDialogOpen} onOpenChange={setBookDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingBook ? "Edit Book Record" : "Add New Book"}</DialogTitle>
            <DialogDescription>
              {editingBook
                ? "Update book catalog details. ISBN must remain unique."
                : "Insert a new title into BOOK and automatically generate its initial BOOK_COPY rows."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBook} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="book-category">Category</Label>
              <Select
                value={bookForm.categoryId}
                onValueChange={(value) =>
                  setBookForm((previous) => ({ ...previous, categoryId: value ?? "" }))
                }
              >
                <SelectTrigger id="book-category" className="w-full">
                  <SelectValue placeholder="Select category">
                    {bookForm.categoryId
                      ? (categories.find(
                          (category) => String(category.categoryId) === bookForm.categoryId
                        )?.categoryName ?? "Select category")
                      : "Select category"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.categoryId} value={String(category.categoryId)}>
                      {category.categoryName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="book-title">Title</Label>
              <Input
                id="book-title"
                required
                value={bookForm.title}
                onChange={(event) =>
                  setBookForm((previous) => ({ ...previous, title: event.target.value }))
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="book-author">Author</Label>
                <Input
                  id="book-author"
                  required
                  value={bookForm.author}
                  onChange={(event) =>
                    setBookForm((previous) => ({ ...previous, author: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="book-publisher">Publisher</Label>
                <Input
                  id="book-publisher"
                  required
                  value={bookForm.publisher}
                  onChange={(event) =>
                    setBookForm((previous) => ({ ...previous, publisher: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="book-isbn">ISBN (Unique)</Label>
                <Input
                  id="book-isbn"
                  required
                  className="font-mono"
                  placeholder="978-0-..."
                  value={bookForm.isbn}
                  onChange={(event) =>
                    setBookForm((previous) => ({ ...previous, isbn: event.target.value }))
                  }
                />
              </div>
              {!editingBook ? (
                <div className="space-y-1.5">
                  <Label htmlFor="book-copies">Initial Physical Copies</Label>
                  <Input
                    id="book-copies"
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={bookForm.initialCopies}
                    onChange={(event) =>
                      setBookForm((previous) => ({
                        ...previous,
                        initialCopies: event.target.value,
                      }))
                    }
                  />
                </div>
              ) : null}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBookDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={bookPending}>
                {bookPending ? <Spinner className="size-3.5" /> : null}
                {editingBook ? "Save Book" : "Create Book"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Category Dialog */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingCat ? "Rename Category" : "New Category"}</DialogTitle>
            <DialogDescription>
              Categories organize titles in the catalog (1:M with BOOK).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                required
                placeholder="e.g., Cybersecurity"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={catPending}>
                {catPending ? <Spinner className="size-3.5" /> : null}
                Save Category
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Physical Copies Master-Detail Sheet */}
      <Sheet
        open={Boolean(activeBook)}
        onOpenChange={(open) => {
          if (!open) setActiveBookId(null)
        }}
      >
        <SheetContent className="sm:max-w-md">
          {activeBook ? (
            <>
              <SheetHeader className="border-b">
                <SheetTitle>{activeBook.title}</SheetTitle>
                <SheetDescription>
                  ISBN: <span className="font-mono">{activeBook.isbn}</span> ·{" "}
                  {activeBook.availableCopies} of {activeBook.totalCopies} copies available
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                <form
                  onSubmit={handleAddCopies}
                  className="flex items-end gap-2 rounded-lg border bg-muted/40 p-3"
                >
                  <div className="flex-1 space-y-1">
                    <Label htmlFor="add-copy-count">Add Physical Copies</Label>
                    <Input
                      id="add-copy-count"
                      type="number"
                      min={1}
                      max={20}
                      value={addCopyCount}
                      onChange={(e) => setAddCopyCount(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={copyPending}>
                    {copyPending ? <Spinner className="size-3.5" /> : <StackPlusIcon className="size-4" />}
                    Add Copies
                  </Button>
                </form>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Physical Copies (<code className="font-mono">BOOK_COPY</code> records)
                  </p>
                  {activeBook.copies.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No physical copies registered yet.</p>
                  ) : (
                    <div className="divide-y rounded-lg border">
                      {activeBook.copies.map((copy) => (
                        <div
                          key={copy.copyId}
                          className="flex items-center justify-between px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-xs font-semibold tabular-nums">
                              Copy #{copy.copyId}
                            </span>
                            <StatusBadge status={copy.availabilityStatus} />
                          </div>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            disabled={copy.availabilityStatus === "Borrowed"}
                            title={
                              copy.availabilityStatus === "Borrowed"
                                ? "Cannot delete borrowed copy"
                                : "Delete copy"
                            }
                            onClick={() =>
                              setConfirmTarget({
                                kind: "copy",
                                id: copy.copyId,
                                label: `Copy #${copy.copyId}`,
                              })
                            }
                          >
                            <TrashIcon className="size-4 text-destructive" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Reusable Confirm Delete AlertDialog */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null)
        }}
        title={`Delete ${confirmTarget?.label ?? "record"}?`}
        description="This action permanently deletes the record from MySQL. Foreign key constraints will block deletion if related borrowing history exists."
        confirmLabel="Delete"
        destructive
        loading={deletePending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
