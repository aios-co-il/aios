import { z } from "zod";
import { parseFacebookPages } from "./parseFacebookPages";

/** Preserve legacy numeric display settings without exposing untyped fields. */
export function readFacebookDisplaySettings(value: unknown) {
  return facebookDisplaySettingsSchema.parse(value);
}

const displayText = z
  .union([
    z.string(),
    z
      .number()
      .finite()
      .transform((value) => String(value)),
  ])
  .optional()
  .catch(undefined);

const facebookDisplaySettingsSchema = z
  .object({
    page_id: displayText,
    page_name: displayText,
    fb_user_name: displayText,
    pixel_id: displayText,
    test_event_code: displayText,
    pages: z.unknown().transform(parseFacebookPages),
    form_mappings: z
      .unknown()
      .transform((value) =>
        z.record(z.unknown()).safeParse(value).success
          ? Object.keys(value ?? {})
          : [],
      ),
  })
  .transform(({ form_mappings, ...settings }) => ({
    ...settings,
    formIds: form_mappings,
  }))
  .catch({ pages: [], formIds: [] });
