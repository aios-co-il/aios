/** Prompt size limits shared by the direct launchers. */
export const MAX_TEXT = 100_000;

export function clip(text: string, max = MAX_TEXT): string {
  return text.length > max ? text.slice(0, max) : text;
}
