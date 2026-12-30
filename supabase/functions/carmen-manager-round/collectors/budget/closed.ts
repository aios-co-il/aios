/** Leaves out the findings a person already closed, until the budget moves again. */
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import { asRecord } from "../../../_shared/reconcile/json.ts";
import type { CollectorContext, FindingCandidate } from "../types.ts";

/**
 * A change stays in the checked days after a person resolves its finding, and
 * the upsert would open it again. A later change of the same budget that day
 * ends at another amount, so it is raised.
 */
export async function withoutClosed(
  ctx: Pick<CollectorContext, "db" | "tenantId">,
  findings: Array<FindingCandidate>,
  windowStart: Date,
): Promise<Array<FindingCandidate>> {
  if (!findings.length) {
    return [];
  }
  const { data, error } = await ctx.db
    .from("carmen_findings")
    .select("fingerprint, evidence")
    .eq("tenant_id", ctx.tenantId)
    .eq("kind", "budget_change")
    .eq("status", "resolved")
    .not("resolved_by", "is", null)
    .gte("resolved_at", windowStart.toISOString());
  throwIf(error, "carmen_findings closed");
  const closed = new Set(
    (data ?? []).map((row) => key(row.fingerprint, row.evidence)),
  );
  return findings.filter((f) => !closed.has(key(f.fingerprint, f.evidence)));
}

/** A finding's budget and day with the amount it ended at. */
function key(fingerprint: string, evidence: unknown): string {
  return `${fingerprint}=${asRecord(evidence).to}`;
}
