import { z } from "npm:zod@3.25.76";
import type { Json } from "./database.types.ts";

export const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema.optional()),
  ]),
);

/** Validate an opaque wire payload before persisting it in a generated JSON column. */
export function jsonColumn(value: unknown): Json {
  return jsonSchema.parse(value);
}
