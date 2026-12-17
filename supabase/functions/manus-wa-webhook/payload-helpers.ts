import type { Json } from "../_shared/database.types.ts";

/** Last 9 digits — matches existing lead/client matching policy. */
export function normalizePhone(p: string): string {
  return (p || "").replace(/\D/g, "").slice(-9);
}

/** Inspect a JSON object without assuming the provider's envelope shape. */
export function pickObj(
  ...candidates: Array<Json | undefined>
): { [key: string]: Json | undefined } | null {
  for (const candidate of candidates) {
    if (
      candidate &&
      typeof candidate === "object" &&
      !Array.isArray(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}
