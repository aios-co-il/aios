/** Lowercase text without spaces, dashes and quote marks, for loose matching. */
export function compactText(value: string): string {
  return value.toLowerCase().replace(/[\s_\-–—'"`״׳]/g, "");
}
