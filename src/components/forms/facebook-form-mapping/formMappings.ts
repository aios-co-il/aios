import { z } from "zod";
import type { StoredFacebookSettings } from "./useMappingData";

/** Keep every saved form removable, with safe editor defaults for rejected entries. */
export function parseFormMappings(
  settings: StoredFacebookSettings | null,
): Record<string, StoredFormMapping> {
  return Object.fromEntries(
    Object.entries(settings?.form_mappings ?? {}).map(
      ([formId, value]): [string, StoredFormMapping] => {
        const parsed = storedFormMappingSchema.safeParse(value);
        return [
          formId,
          parsed.success ? parsed.data : storedFormMappingSchema.parse({}),
        ];
      },
    ),
  );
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
