export function pickFn(
  entity_type: string,
): { fn: string; level?: string } | null {
  if (entity_type.startsWith("fb_")) {
    return { fn: "carmen-fb-tools" };
  }
  if (entity_type.startsWith("google_")) {
    return { fn: "carmen-google-tools" };
  }
  return null;
}
