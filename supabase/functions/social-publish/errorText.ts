import { getPath } from "../_shared/provider-json.ts";

/** Error Text. */
export function errorText(error: unknown): string {
  return String(getPath(error, "message") || error);
}
