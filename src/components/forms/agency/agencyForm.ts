import * as z from "zod";

/** The agency form's schema, shared by the add form and the edit dialog. */
export const agencyFormSchema = z.object({
  name: z.string().min(1, "שם הסוכנות הוא שדה חובה"),
  contact_name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("כתובת אימייל לא תקינה").optional().or(z.literal("")),
  folder_link: z.string().url("קישור לא תקין").optional().or(z.literal("")),
  start_date: z.string().optional(),
  notes: z.string().optional(),
});

export type AgencyFormValues = z.infer<typeof agencyFormSchema>;

type AgencyRow = {
  name?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  folder_link?: string | null;
  start_date?: string | null;
  notes?: string | null;
};

/** The form's values for an agency row, or empty values for a new one. */
export function agencyFormValues(agency: AgencyRow = {}): AgencyFormValues {
  return {
    name: agency.name || "",
    contact_name: agency.contact_name || "",
    phone: agency.phone || "",
    email: agency.email || "",
    folder_link: agency.folder_link || "",
    start_date: agency.start_date || "",
    notes: agency.notes || "",
  };
}

/** The agencies row columns the form writes; empty optional fields are saved as null. */
export function agencyRowFromForm(values: AgencyFormValues) {
  return {
    name: values.name,
    contact_name: values.contact_name || null,
    phone: values.phone || null,
    email: values.email || null,
    folder_link: values.folder_link || null,
    start_date: values.start_date || null,
    notes: values.notes || null,
  };
}
