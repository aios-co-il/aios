// Queues the messages after a delay step in the org's approval queue, when its
// follow-up switch is on (tenant_agent_approval_settings).
import {
  type FollowUpStep,
  followUpSends,
  stepConfig,
} from "../_shared/automation-delay/follow-up-sends.ts";
import { loadFollowUpApprovalRequired } from "../_shared/carmen/approvals/load-outbound-setting.ts";
import { loadCarmenAgent } from "../_shared/carmen/load-carmen-agent.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { PausedRun } from "./resume-run.ts";

/** Approving later than this would follow up on a conversation that moved on. */
const APPROVAL_TTL_MS = 7 * 24 * 60 * 60_000;

/**
 * Queues the run's next messages for approval; false when the org's switch is
 * off or no step up to the next delay messages a contact. The approved row goes
 * to carmen-approval-execute's release_follow_up, which lets the run go on.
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
  await queueFollowUp(db, run, sends);
  return true;
}

/** Inserts the pending row; the approvals tab lists it under the org's agent. */
async function queueFollowUp(
  db: DbClient,
  run: PausedRun,
  sends: Array<FollowUpStep>,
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
  const texts = await messageTexts(db, run.tenant_id, sends);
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

/** Each message's text as written in the step or its template, variables unfilled. */
async function messageTexts(
  db: DbClient,
  tenantId: string,
  sends: Array<FollowUpStep>,
): Promise<Array<string>> {
  const configs = sends.map(stepConfig);
  const ids = configs.map((config) => config.template_id).filter(isText);
  const templates = new Map<string, string>();
  if (ids.length > 0) {
    const { data, error } = await db
      .from("message_templates")
      .select("id, name, body_text")
      .eq("tenant_id", tenantId)
      .in("id", ids);
    if (error) {
      throw error;
    }
    for (const one of data) {
      templates.set(one.id, one.body_text || one.name);
    }
  }
  return configs.map((config, index) => {
    const template = templates.get(String(config.template_id));
    const texts = [
      template,
      config.message_template,
      config.body_template,
      config.subject_template,
    ];
    return texts.find(isText) ?? `שליחה: ${sends[index].action_type}`;
  });
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
