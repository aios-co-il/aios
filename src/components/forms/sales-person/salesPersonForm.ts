import * as z from "zod";

/** The sales person form's schema, shared by the add form and the edit dialog. */
export const salesPersonFormSchema = z.object({
  full_name: z.string().min(1, "שם מלא הוא שדה חובה"),
  email: z.string().email("כתובת אימייל לא תקינה").optional().or(z.literal("")),
  phone: z.string().optional(),
  active: z.boolean().default(true),
  agency_id: z.string().min(1, "סוכנות היא שדה חובה"),
  notes: z.string().optional(),
  folder_link: z.string().optional(),
});

export type SalesPersonFormValues = z.infer<typeof salesPersonFormSchema>;
