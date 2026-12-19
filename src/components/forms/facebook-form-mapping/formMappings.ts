import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";
import { isRecord } from "../../../../supabase/functions/_shared/is-record";

/** The raw form_mappings object of a Facebook integration's settings. */
export function rawFormMappings(
  settings: StoredFacebookSettings | null,
): Record<string, Json | undefined> {
  const mappings = settings?.form_mappings;
  return isRecord(mappings) ? { ...mappings } : {};
}

/** Readable form mappings; entries that are not objects are skipped. */
export function parseFormMappings(
  settings: StoredFacebookSettings | null,
): Record<string, StoredFormMapping> {
  const result: Record<string, StoredFormMapping> = {};
  for (const [formId, value] of Object.entries(rawFormMappings(settings))) {
    const mapping = storedFormMappingSchema.safeParse(value);
    if (mapping.success) {
      result[formId] = mapping.data;
    }
  }
  return result;
}

/** Lead-form endpoint data at the frontend's untyped invoke boundary. */
export function parseLeadForms(value: unknown) {
  return z
    .object({
      forms: z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
            status: z.string(),
            fields: z.array(
              z.object({
                key: z.string(),
                label: z.string(),
                type: z.string(),
              }),
            ),
          }),
        )
        .optional()
        .default([]),
    })
    .parse(value || {});
}

/** Keep settings extensions and the existing mapping object identity at the read boundary. */
export function readFacebookSettings(
  value: Json | undefined,
): StoredFacebookSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const mappings = value.form_mappings;
  return {
    ...value,
    form_mappings: isRecord(mappings) ? mappings : undefined,
  };
}

/** Saved mapping editors accept text page IDs without display coercion. */
export function getStoredPageId(
  settings: StoredFacebookSettings | null | undefined,
) {
  return z.string().optional().catch(undefined).parse(settings?.page_id);
}

export type FormMapping = {
  field_mappings: Record<string, string>;
  agency_id: string | null;
  client_id?: string | null;
  create_crm_lead?: boolean;
  sales_person_id: string | null; // legacy single
  sales_person_ids?: Array<string> | null; // new multi-select
  tag_id: string | null;
};

export type StoredFormMapping = FormMapping & {
  form_name?: string;
  page_id?: string | null;
};

const optString = z.string().optional().catch(undefined);

const nullableString = z.string().nullable().catch(null);

/** The string-valued entries of an object; anything else reads as `{}`. */
const stringRecord = z
  .record(z.unknown())
  .catch({})
  .transform((value) =>
    Object.fromEntries(
      Object.entries(value).flatMap(([key, entry]): Array<[string, string]> => {
        const text = z.string().safeParse(entry);
        return text.success ? [[key, text.data]] : [];
      }),
    ),
  );

const storedFormMappingSchema = z.object({
  field_mappings: stringRecord,
  agency_id: nullableString,
  client_id: nullableString,
  create_crm_lead: z.boolean().optional().catch(undefined),
  sales_person_id: nullableString,
  sales_person_ids: z
    .array(z.unknown())
    .transform((ids) =>
      ids.filter((id): id is string => typeof id === "string"),
    )
    .optional()
    .catch(undefined),
  tag_id: nullableString,
  form_name: optString,
  page_id: optString,
});

export type StoredFacebookSettings = {
  page_id?: Json;
  form_mappings?: Record<string, Json | undefined>;
};
