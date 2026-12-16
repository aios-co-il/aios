import type { Json } from "../../_shared/database.types.ts";

/** A JSON object of unknown shape. */
export type JsonRecord = { [key: string]: Json | undefined };

/** Inspect a JSON object without assuming the provider's envelope shape. */
export function pickObj(
  ...candidates: Array<Json | undefined>
): JsonRecord | null {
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
