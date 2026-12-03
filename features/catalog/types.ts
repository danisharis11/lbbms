export type CopyAvailability = "Available" | "Borrowed"

export interface CategoryItem {
  categoryId: number
  categoryName: string
  bookCount: number
}

export interface BookCopyItem {
  copyId: number
  bookId: number
  availabilityStatus: CopyAvailability
}

export interface CatalogBookItem {
  bookId: number
  categoryId: number
  categoryName: string
  title: string
  author: string
  publisher: string
  isbn: string
  totalCopies: number
  availableCopies: number
  copies: BookCopyItem[]
}
