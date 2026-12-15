/** Reading site-editor's request body: each value is checked before an action uses it. */
import {
  type DocumentKind,
  SiteWriteError,
} from "../_shared/site-write/editor.ts";

/** The request's JSON object body. */
export async function readJson(
  request: Request,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new SiteWriteError("invalid", "body must be a JSON object");
  }
  return body as Record<string, unknown>;
}

/** A document kind from the body. */
export function kindOf(value: unknown): DocumentKind {
  if (
    value === "page" ||
    value === "post" ||
    value === "theme" ||
    value === "chrome"
  ) {
    return value;
  }
  throw new SiteWriteError(
    "invalid",
    "kind must be page, post, theme or chrome",
  );
}

/** A required string from the body. */
export function stringOf(value: unknown, name: string): string {
  if (typeof value === "string" && value.length > 0 && value.length <= 200) {
    return value;
  }
  throw new SiteWriteError("invalid", `${name} is required`);
}

/** A whole version number of at least `min`. */
export function versionOf(value: unknown, min: number): number {
  if (typeof value === "number" && Number.isInteger(value) && value >= min) {
    return value;
  }
  throw new SiteWriteError("invalid", "version must be a whole number");
}
