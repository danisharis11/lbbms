import { z } from "zod"

export const categorySchema = z.object({
  categoryName: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(100, "Category name must not exceed 100 characters."),
})

export const createBookSchema = z.object({
  categoryId: z.coerce.number().int().positive("Please select a category."),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(200, "Title must not exceed 200 characters."),
  author: z
    .string()
    .trim()
    .min(2, "Author is required.")
    .max(150, "Author must not exceed 150 characters."),
  publisher: z
    .string()
    .trim()
    .min(2, "Publisher is required.")
    .max(150, "Publisher must not exceed 150 characters."),
  isbn: z
    .string()
    .trim()
    .min(6, "ISBN must be at least 6 characters.")
    .max(30, "ISBN must not exceed 30 characters."),
  initialCopies: z.coerce
    .number()
    .int()
    .min(1, "Add at least 1 physical copy.")
    .max(20, "You can add up to 20 copies at once."),
})

export const updateBookSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive("Please select a category."),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(200, "Title must not exceed 200 characters."),
  author: z
    .string()
    .trim()
    .min(2, "Author is required.")
    .max(150, "Author must not exceed 150 characters."),
  publisher: z
    .string()
    .trim()
    .min(2, "Publisher is required.")
    .max(150, "Publisher must not exceed 150 characters."),
  isbn: z
    .string()
    .trim()
    .min(6, "ISBN must be at least 6 characters.")
    .max(30, "ISBN must not exceed 30 characters."),
})

export const addCopiesSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  count: z.coerce
    .number()
    .int()
    .min(1, "Add at least 1 copy.")
    .max(20, "Maximum 20 copies per batch."),
})

export type CategoryInput = z.infer<typeof categorySchema>
export type CreateBookInput = z.infer<typeof createBookSchema>
export type UpdateBookInput = z.infer<typeof updateBookSchema>
export type AddCopiesInput = z.infer<typeof addCopiesSchema>
