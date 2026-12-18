import { z } from "npm:zod@3.25.76";

/** `name` of an embedded relation (`clients(name)`) whose select type is unresolved. */
const relationNameSchema = z.object({ name: z.unknown() }).catch({});

/** Reads a joined client name without exposing scalar values. */
export function relationName(value: unknown): unknown {
  return relationNameSchema.parse(value).name;
}
