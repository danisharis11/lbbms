import { z } from "zod"

export const requestExtensionSchema = z.object({
  detailId: z.coerce.number().int().positive("Invalid borrowed item."),
  requestedDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a valid requested due date."),
})

export type RequestExtensionInput = z.infer<typeof requestExtensionSchema>
