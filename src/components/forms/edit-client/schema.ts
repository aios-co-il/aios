import * as z from "zod";
import { type ClientAdLinks, isAdAccountLink } from "@/lib/adAccountUrl";
import {
  clientTimelineRangeValid,
  isStrictClientTimelineDate,
  normalizeOptionalClientDate,
} from "@/lib/clientTimelineDate";

/** An optional link to that platform's ads account, as saved on the client. */
function directLink(field: keyof ClientAdLinks) {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || isAdAccountLink(field, value), {
      message:
        field === "google_ads_url"
          ? "קישור צריך להיות לכתובת https://ads.google.com"
          : "קישור צריך להיות לכתובת https של Facebook",
    })
    .optional();
}

function optionalTimelineDateField(validateFormat: boolean) {
  if (!validateFormat) {
    return z.string().optional();
  }
  return z
    .string()
    .optional()
    .refine(
      (value) =>
        value === undefined ||
        normalizeOptionalClientDate(value) === null ||
        isStrictClientTimelineDate(value.trim()),
      { message: "תאריך חייב להיות בפורמט YYYY-MM-DD" },
    );
}

function buildClientFormFieldsSchema(options: {
  validateTimelineFormat: boolean;
}) {
  return z.object({
    name: z.string().min(1, "שם הלקוח נדרש"),
    contact_name: z.string().optional(),
    agency_id: z.string().min(1, "סוכנות נדרשת"),
    phone: z.string().optional(),
    email: z
      .string()
      .email("כתובת אימייל לא תקינה")
      .optional()
      .or(z.literal("")),
    folder_link: z.string().url("קישור לא תקין").optional().or(z.literal("")),
    retainer: z.string().optional(),
    monthly_budget: z.string().optional(),
    website: z.string().url("כתובת אתר לא תקינה").optional().or(z.literal("")),
    notes: z.string().optional(),
    status: z.enum(["active", "paused", "ended", "onboarding"]),
    mood_status: z
      .enum(["happy", "wavering", "churn_risk", "not_progressing"])
      .optional(),
    is_seo_client: z.boolean().default(false),
    tier: z.enum(["A", "B", "C"]).optional().nullable(),
    services: z.array(z.string()).default([]),
    meta_ads_account_id: z.string().optional(),
    google_ads_account_id: z.string().optional(),
    google_ads_url: directLink("google_ads_url"),
    meta_ads_url: directLink("meta_ads_url"),
    start_date: optionalTimelineDateField(options.validateTimelineFormat),
    end_date: optionalTimelineDateField(options.validateTimelineFormat),
  });
}

function timelineRangeRefine(
  values: z.infer<ReturnType<typeof buildClientFormFieldsSchema>>,
  ctx: z.RefinementCtx,
) {
  const start = normalizeOptionalClientDate(values.start_date);
  const end = normalizeOptionalClientDate(values.end_date);
  if (start && end && !clientTimelineRangeValid(start, end)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "תאריך הסיום חייב להיות אחרי או בתאריך ההתחלה",
      path: ["end_date"],
    });
  }
}

/** Full client dialog validation; omit timeline range unless a date field changed. */
export function buildClientFormSchema(options?: {
  validateTimelineRange?: boolean;
  validateTimelineFormat?: boolean;
}) {
  const validateTimelineFormat = options?.validateTimelineFormat ?? true;
  const clientFormFieldsSchema = buildClientFormFieldsSchema({
    validateTimelineFormat,
  });

  if (!options?.validateTimelineRange) {
    return clientFormFieldsSchema;
  }
  return clientFormFieldsSchema.superRefine(timelineRangeRefine);
}

export const clientFormSchema = buildClientFormSchema({
  validateTimelineRange: true,
  validateTimelineFormat: true,
});

export type ClientFormValues = z.infer<
  ReturnType<typeof buildClientFormFieldsSchema>
>;

/** The form's starting values for a client row. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- client rows come untyped from several lists
export function clientFormDefaults(client: any): ClientFormValues {
  return {
    name: client.name || "",
    contact_name: client.contact_name || "",
    agency_id: client.agency_id || "",
    phone: client.phone || "",
    email: client.email || "",
    folder_link: client.folder_link || "",
    retainer: "",
    monthly_budget: "",
    website: client.website || "",
    notes: client.notes || "",
    status: client.status || "active",
    mood_status: client.mood_status || "happy",
    is_seo_client: client.is_seo_client || false,
    tier: client.tier || null,
    services: client.services || [],
    meta_ads_account_id: client.meta_ads_account_id || "",
    google_ads_account_id: client.google_ads_account_id || "",
    // The clients list does not carry these; the lookup below fills them.
    google_ads_url: "",
    meta_ads_url: "",
    start_date: client.start_date || "",
    end_date: client.end_date || "",
  };
}
