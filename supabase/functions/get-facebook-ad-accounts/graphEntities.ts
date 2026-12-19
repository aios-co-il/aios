import { asRecords } from "../_shared/provider-json.ts";
import { z } from "npm:zod@3.25.76";

const text = z.string().nullish().catch(undefined);
const metric = z.union([z.string(), z.number()]).nullish().catch(undefined);
const entity = z
  .object({
    id: text,
    name: text,
    account_status: metric,
    currency: text,
    amount_spent: metric,
    business: z.object({ id: text, name: text }).nullish().catch(undefined),
    business_id: text,
    business_name: text,
  })
  .passthrough();

export type GraphEntity = z.infer<typeof entity>;

/** Named account/business fields at Graph's untyped pagination boundary; extensions survive. */
export function graphEntities(value: unknown): Array<GraphEntity> {
  return asRecords(value).map((row) => entity.parse(row));
}
