import { z } from "npm:zod@3.25.76";
import { jsonSchema } from "../../_shared/google-oauth/tenant-connection.ts";

const optionalText = z.string().optional().catch(undefined);
const accountId = z.union([z.string(), z.number()]).nullish().catch(undefined);
const schema = z
  .object({
    data_source: optionalText,
    date_range: optionalText,
    customer_id: accountId,
    manager_id: accountId,
    integrationId: optionalText,
    integration_id: optionalText,
    campaign_type: optionalText,
  })
  .catchall(jsonSchema.optional())
  .catch({});

export type TableSettings = z.infer<typeof schema>;

/** Read the report's known settings while retaining opaque stored extension keys. */
export function readTableSettings(value: unknown): TableSettings {
  return schema.parse(value);
}
