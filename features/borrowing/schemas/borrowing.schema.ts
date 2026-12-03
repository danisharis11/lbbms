import { z } from "zod"

export const submitBorrowingSchema = z.object({
  copyIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "Select at least 1 available book copy.")
    .max(3, "You can request at most 3 book copies at one time."),
})

export type SubmitBorrowingInput = z.infer<typeof submitBorrowingSchema>
