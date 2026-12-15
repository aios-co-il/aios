/** Reading a site tool's arguments: each helper refuses a missing or wrong value by name. */
import { type DocumentKind, SiteWriteError } from "../editor.ts";
import { isPlainObject } from "../content-ops.ts";

const KINDS: ReadonlyArray<DocumentKind> = ["page", "post", "theme", "chrome"];

function invalid(message: string): never {
  throw new SiteWriteError("invalid", message);
}

export function text(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === "string" && value.trim()
    ? value.trim()
    : invalid(`${key} is required`);
}

export function optionalText(
  args: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = args[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function count(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : invalid(`${key} must be a whole number of 0 or more`);
}

export function object(
  args: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const value = args[key];
  return isPlainObject(value) ? value : invalid(`${key} must be an object`);
}

export function kind(args: Record<string, unknown>): DocumentKind {
  const value = args.kind;
  return (
    KINDS.find((k) => k === value) ??
    invalid(`kind must be one of ${KINDS.join(", ")}`)
  );
}

/** A slug of lowercase letters, digits and dashes. */
export function slug(args: Record<string, unknown>, key = "slug"): string {
  const value = text(args, key);
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    ? value
    : invalid(`${key} must be lowercase letters, digits and dashes`);
}

/** The site path that shows a document, for its preview link. */
export function pathOf(kind: DocumentKind, documentSlug: string): string {
  if (kind === "post") {
    return `/academy/${documentSlug}`;
  }
  if (kind === "page" && documentSlug !== "home") {
    return `/${documentSlug}`;
  }
  return "/";
}
