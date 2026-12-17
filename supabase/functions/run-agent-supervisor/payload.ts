import { z } from "npm:zod@3.25.76";
import type { Json } from "../_shared/database.types.ts";
// Run context and registered tool arguments/results are opaque wire payloads.
// Consumers parse a specific domain envelope before reading known fields.
export const runtimePayloadSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(runtimePayloadSchema),
    z.record(z.string(), runtimePayloadSchema),
  ]),
);
