// Meta's rules for template names and positional {{n}} variables.

/** A template name: lowercase snake case, 1-512 characters. */
export const TEMPLATE_NAME = /^[a-z0-9_]{1,512}$/;

/** A validation failure, sent as `{ error }` with status 400. */
export type Invalid = { invalid: string };

/** The numbers of the {{n}} variables in `text`, in order. */
export function placeholderIndexes(text: string): Array<number> {
  return [...text.matchAll(/\{\{(\d+)\}\}/g)].map((match) => Number(match[1]));
}

/** The distinct variable numbers, ascending. */
export function distinctIndexes(text: string): Array<number> {
  return [...new Set(placeholderIndexes(text))].sort((a, b) => a - b);
}

/** True when the numbers run 1, 2, 3 … with no gap. */
export function isSequential(indexes: Array<number>): boolean {
  return !indexes.some((value, index) => value !== index + 1);
}
