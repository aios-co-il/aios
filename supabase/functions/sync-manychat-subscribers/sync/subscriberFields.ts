import { z } from "npm:zod@3.25.76";

const text = z
  .union([z.string(), z.number().finite()])
  .transform(String)
  .optional()
  .catch(undefined);
const subscriber = z.object({ id: text, phone: text }).catch({});
const contact = z.object({ phone: text }).catch({});
const payload = z
  .object({
    subscriber,
    contact,
    subscriber_id: text,
    subscriberId: text,
    phone: text,
  })
  .catch({ subscriber: {}, contact: {} });

/** Normalize finite numeric provider fields before subscriber matching. */
export function subscriberFields(value: unknown) {
  return payload.parse(value);
}
