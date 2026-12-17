import { z } from "npm:zod@3.25.76";
import { jsonSchema } from "../../_shared/google-oauth/tenant-connection.ts";

const optionalText = z.string().nullish().catch(undefined);
const schema = z
  .object({
    refresh_token: optionalText,
    expires_at: z.union([z.string(), z.number()]).nullish().catch(undefined),
    needs_reauth: jsonSchema.optional(),
    last_auth_error: optionalText,
    last_auth_error_at: optionalText,
  })
  .catchall(jsonSchema.optional())
  .catch({});

export type ConnectionSettings = z.infer<typeof schema>;

/** Keep JSON extensions and legacy needs_reauth truthiness while narrowing credentials. */
export function readConnectionSettings(value: unknown): ConnectionSettings {
  return schema.parse(value);
}
