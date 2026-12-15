/**
 * Counts of the reads check-tenant-scope flags, per file, and their comparison
 * with the baseline that lets reads older than the guard stay.
 */
import type { Finding } from "./check-tenant-scope.ts";

/** Per file, the count of each kind of read that needs a reason. */
export type Counts = Record<string, Record<Finding["kind"], number>>;

/** Totals per file and kind. */
export function countFindings(findings: Array<Finding>): Counts {
  const counts: Counts = {};
  for (const finding of findings) {
    counts[finding.path] ??= { unscoped: 0, tenantList: 0 };
    counts[finding.path][finding.kind] += 1;
  }
  return counts;
}

/** Each file and kind whose count rose above its baseline, as a message. */
export function compareToBaseline(
  counts: Counts,
  baseline: Counts,
  findings: Array<Finding>,
): Array<string> {
  const errors: Array<string> = [];
  for (const [path, count] of Object.entries(counts)) {
    for (const kind of ["unscoped", "tenantList"] as const) {
      const allowed = baseline[path]?.[kind] ?? 0;
      if (count[kind] <= allowed) {
        continue;
      }
      const reads = findings
        .filter((finding) => finding.path === path && finding.kind === kind)
        .map((finding) => `${finding.path}:${finding.line} (${finding.table})`);
      errors.push(
        `${path}: ${count[kind]} ${describeKind(kind)}, baseline ${allowed}:\n    ${reads.join("\n    ")}`,
      );
    }
  }
  return errors;
}

/** The kind, as the error names it. */
function describeKind(kind: Finding["kind"]): string {
  return kind === "unscoped"
    ? "reads of a tenant table without a tenant_id filter"
    : 'reads with a tenant list (.in("tenant_id", …))';
}
