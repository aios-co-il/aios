import { z } from "npm:zod@3.25.76";

/** `name` of an embedded relation (`clients(name)`) whose select type is unresolved. */
const relationNameSchema = z.object({ name: z.unknown() }).catch({});

/** Reads a joined client name without exposing scalar values. */
export function relationName(value: unknown): unknown {
  return relationNameSchema.parse(value).name;
}

/** Legacy finance row; the embedded client name is read from `clients`. */
const financeEntrySchema = z.object({ clients: z.unknown() }).passthrough();

/** Projects valid finance rows while preserving their original fields. */
export function financeEntries(rows: Array<unknown>) {
  return rows.flatMap((row) => {
    const entry = financeEntrySchema.safeParse(row);
    return entry.success
      ? [{ ...entry.data, client_name: relationName(entry.data.clients) }]
      : [];
  });
}
