/** Interpret the model's approval flag consistently before queueing or display. */
export function requiresApproval(value: unknown): boolean {
  return value === true || value === "true";
}
