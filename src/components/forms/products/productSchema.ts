import * as z from "zod";

export const productFormSchema = z.object({
  name: z.string().min(1, "שם המוצר הוא שדה חובה"),
  description: z.string().optional(),
  price: z.string().min(1, "מחיר המוצר הוא שדה חובה"),
  active: z.boolean().default(true),
  agency_id: z.string().optional(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
