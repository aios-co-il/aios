/** Only an explicit boolean false means the model waived human approval. */
export function requiresApproval(value: unknown): boolean {
  return value !== false;
}
