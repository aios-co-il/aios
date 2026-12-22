/** The editor renders at most twenty merge inputs and always at least one. */
export function mergeInputCount(value: unknown): number {
  return Math.min(20, Math.max(1, Math.floor(Number(value) || 2)));
}
