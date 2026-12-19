import { z } from "zod";

export const formSchema = z.object({
  full_name: z.string().min(1, "שם מלא הוא שדה חובה"),
  agency_ids: z.array(z.string()).min(1, "יש לבחור לפחות סוכנות אחת"),
  roles: z.array(z.string()).optional(),
  phone: z.string().optional(),
  email: z.string().email("כתובת אימייל לא תקינה").optional().or(z.literal("")),
  folder_link: z.string().url("קישור לא תקין").optional().or(z.literal("")),
  notes: z.string().optional(),
  whatsapp_group_id: z.string().optional(),
});

export type FormValues = z.infer<typeof formSchema>;
