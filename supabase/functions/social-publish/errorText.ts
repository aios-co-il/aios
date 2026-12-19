import { getPath } from "../_shared/provider-json.ts";

/** Read the existing provider failure text without assuming an Error instance. */
export function errorText(error: unknown): string {
  return String(getPath(error, "message") || error);
}
