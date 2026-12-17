import { z } from "npm:zod@3.25.76";

const template = z.object({
  name: z.string().optional().catch(undefined),
  language: z.string().optional().catch(undefined),
  components: z.unknown(),
});
const text = z.unknown().transform((value) => String(value ?? ""));
const component = z.object({ type: text, text });

/** Invalid list entries still fail the caller's existing template-read catch. */
export function templateRecords(value: unknown) {
  return Array.isArray(value) ? value.map((row) => template.parse(row)) : [];
}

/** The component strings retain the existing String/nullish conversion. */
export function componentRecords(value: unknown) {
  return Array.isArray(value) ? value.map((row) => component.parse(row)) : [];
}
