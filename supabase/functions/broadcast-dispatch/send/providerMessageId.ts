import { z } from "npm:zod@3.25.76";

/** Provider identifiers are text or numbers; malformed responses have no identifier. */
export function providerMessageId(
  value: unknown,
  key: string,
): string | undefined {
  const response = z.record(z.unknown()).safeParse(value);
  if (!response.success) {
    return undefined;
  }

  const id = providerIdSchema.safeParse(response.data[key]);
  return id.success ? String(id.data) : undefined;
}

const providerIdSchema = z.union([z.string().min(1), z.number().finite()]);
