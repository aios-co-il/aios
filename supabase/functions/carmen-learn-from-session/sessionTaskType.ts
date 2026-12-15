/** Normalize the extracted session task name before storing it in memory. */
export function normalizeTaskType(raw?: string | null): string {
  const t = String(raw || "other")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  const allowed = new Set([
    "bugfix",
    "feature",
    "qa",
    "ops",
    "access",
    "campaign",
    "creative",
    "memory",
    "council",
    "other",
  ]);

  return allowed.has(t) ? t : t || "other";
}
