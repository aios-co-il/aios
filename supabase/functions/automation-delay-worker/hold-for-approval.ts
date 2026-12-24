// Queues the messages after a delay step in the org's approval queue, when its
// follow-up switch is on (tenant_agent_approval_settings).
import { followUpSends } from "../_shared/automation-delay/follow-up-sends.ts";
import { loadFollowUpApprovalRequired } from "../_shared/carmen/approvals/load-outbound-setting.ts";
import { loadCarmenAgent } from "../_shared/carmen/load-carmen-agent.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { messageTexts, sendsFingerprint } from "./follow-up-messages.ts";
import type { PausedRun } from "./resume-run.ts";

/** Approving later than this would follow up on a conversation that moved on. */
const APPROVAL_TTL_MS = 7 * 24 * 60 * 60_000;

/**
 * Queues the run's next messages for approval; false when the org's switch is
 * off, no step up to the next delay messages a contact, or a person approved
 * these messages. The approved row goes to carmen-approval-execute's
 * release_follow_up, which hands the run back here. Messages or recipients
 * edited since the approval need a new one.
 */
export async function holdForApproval(
  db: DbClient,
  run: PausedRun,
): Promise<boolean> {
  if (!(await loadFollowUpApprovalRequired(db, run.tenant_id))) {
    return false;
  }
  // tenant-scope: the claimed run names its automation, which another org may own.
  const { data: steps, error } = await db
    .from("automation_flow_steps")
    .select("id, parent_step_id, step_type, action_type, configuration")
    .eq("automation_id", run.automation_id);
  if (error) {
    throw error;
  }
  const sends = followUpSends(steps, run.delay_step_id);
  if (sends.length === 0) {
    return false;
  }
  const texts = await messageTexts(db, run.tenant_id, sends);
  const fingerprint = await sendsFingerprint(sends, texts);
  if (
    run.approved_at !== null &&
    (await lastQueuedFingerprint(db, run)) === fingerprint
  ) {
    return false;
  }
  await queueFollowUp(db, run, texts, fingerprint);
  return true;
}

/** The fingerprint on the run's newest approval row, the one that released it. */
async function lastQueuedFingerprint(
  db: DbClient,
  run: PausedRun,
): Promise<unknown> {
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("context")
    .eq("tenant_id", run.tenant_id)
    .eq("tool_name", "release_follow_up")
    .eq("tool_input->>delayed_run_id", run.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const context = data?.context;
  return context && typeof context === "object" && !Array.isArray(context)
    ? context.sends_fingerprint
    : undefined;
}

/**
 * Holds the run, then inserts the pending row, so an approval always finds a
 * held run. The approvals tab lists the row under the org's agent.
 */
async function queueFollowUp(
  db: DbClient,
  run: PausedRun,
  texts: Array<string>,
  fingerprint: string,
): Promise<void> {
  const agent = await loadCarmenAgent(db, run.tenant_id, { activeOnly: false });
  if (!agent) {
    throw new Error(
      "follow-up approval: the org has no agent to list it under",
    );
  }
  const { data: automation, error: automationError } = await db
    .from("automations")
    .select("name")
    .eq("id", run.automation_id)
    .eq("tenant_id", run.tenant_id)
    .maybeSingle();
  if (automationError) {
    throw automationError;
  }
  const automationName = automation?.name ?? run.automation_id;
  const contact = contactOf(run.payload);
  const { data: held, error: holdError } = await db
    .from("automation_delayed_runs")
    .update({ status: "awaiting_approval" })
    .eq("id", run.id)
    .eq("tenant_id", run.tenant_id)
    .eq("status", "resuming")
    .select("id");
  if (holdError) {
    throw holdError;
  }
  if (held.length === 0) {
    throw new Error("follow-up approval: the run is no longer claimed");
  }
  const { error } = await db.from("agent_approval_queue").insert({
    tenant_id: run.tenant_id,
    agent_id: agent.id,
    requested_by: null,
    action_type: "agent_direct_tool",
    tool_name: "release_follow_up",
    tool_input: {
      delayed_run_id: run.id,
      automation: automationName,
      contact,
      messages: texts,
    },
    title: `פולואפ ל${contact}`,
    description: `פולואפ ל${contact} מהאוטומציה "${automationName}". דחייה עוצרת את ההמשך שלה.\n\n${texts.join("\n\n")}`,
    context: {
      source: "automation_follow_up",
      automation_id: run.automation_id,
      sends_fingerprint: fingerprint,
    },
    status: "pending",
    expires_at: new Date(Date.now() + APPROVAL_TTL_MS).toISOString(),
  });
  if (error) {
    throw error;
  }
}

/** The contact's name and phone, as the paused run knows them. */
function contactOf(payload: PausedRun["payload"]): string {
  const data =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload
      : {};
  const name = data.contact_name || data.company_name || data.name;
  const known = [name, data.phone].filter(Boolean).map(String);
  return known.join(", ") || "איש קשר";
}
