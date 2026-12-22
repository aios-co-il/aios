import { firstActiveLeadStageKeyOrNull } from "../lead-pipeline-stage.ts";
import { loadMessages, sentAt } from "./conversation.ts";
import { deliver } from "./deliver.ts";
import { firstMessageText } from "./greeting.ts";
import { LEAD_COLUMNS, type LeadCard } from "./lead.ts";
import { deliveryTo, isNotRelevant, type OrgRun } from "./org-run.ts";
import {
  dueFollowUp,
  FIRST_FOLLOW_UP_MS,
  FOLLOW_UP_WINDOW_MS,
  LAST_FOLLOW_UP,
} from "./schedule.ts";

/**
 * Writes again to leads who never answered the agent's first message, up to `limit` of them. The
 * clock starts when the first message really went out, so one still waiting for approval, or never
 * approved, gets no follow-up. It stops for good once the lead answers, a person writes to the lead
 * from AIOS, or a meeting is set; a lead a person moved to another stage is left alone.
 */
export async function sendFollowUps(
  run: OrgRun,
  limit: number,
): Promise<number> {
  // An unreadable stage leaves only "contacted", so nothing goes out by mistake.
  const firstStage = await firstActiveLeadStageKeyOrNull(run.db, run.tenantId);
  let count = 0;
  for (const lead of await silentLeads(run)) {
    if (count >= limit) {
      break;
    }
    // The first message itself moves a new lead to "contacted".
    const isUntouched = [firstStage, "contacted"].includes(lead.status);
    if (isUntouched && !isNotRelevant(run, lead)) {
      count += (await followUp(run, lead)) ? 1 : 0;
    }
  }
  return count;
}

/** Leads the agent wrote to in the last days whose follow-ups are not over. */
async function silentLeads(run: OrgRun): Promise<Array<LeadCard>> {
  const { data, error } = await run.db
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("tenant_id", run.tenantId)
    .is("archived_at", null)
    .is("meeting_date", null)
    .lt("agent_follow_up_step", LAST_FOLLOW_UP)
    .gte(
      "agent_first_message_at",
      new Date(run.now - FOLLOW_UP_WINDOW_MS).toISOString(),
    )
    .order("agent_first_message_at", { ascending: true })
    .limit(500);
  if (error) {
    throw new Error(`lead agent: silent leads: ${error.message}`);
  }
  return data;
}

/** Sends the lead the follow-up that is due now; false when none is. */
async function followUp(run: OrgRun, lead: LeadCard): Promise<boolean> {
  const { db, tenantId, automation, now } = run;
  const done = lead.agent_follow_up_step;
  // The first message goes out at this moment or later, so most leads need no chat read.
  const claimedAt = Date.parse(lead.agent_first_message_at ?? "");
  if (!lead.phone || now - claimedAt < FIRST_FOLLOW_UP_MS) {
    return false;
  }
  const messages = await loadMessages(
    db,
    { tenantId, integrationId: automation.line.id, phone: lead.phone },
    now,
  );
  if (
    messages.some(
      (row) => row.direction === "inbound" || row.send_kind === "chat",
    )
  ) {
    await claimStep(run, lead, LAST_FOLLOW_UP);
    return false;
  }
  if (messages.length === 0) {
    return false;
  }
  const times = messages.map(sentAt);
  const step = dueFollowUp(
    automation.followUps,
    {
      done,
      firstSentAt: Math.min(...times),
      lastSentAt: Math.max(...times),
    },
    now,
  );
  const text = step && automation.followUps[step - 1];
  const target = text ? await deliveryTo(run, lead) : null;
  if (!step || !text || !target || !(await claimStep(run, lead, step))) {
    return false;
  }
  const message = firstMessageText(text, lead.contact_name);
  await deliver("follow_up", { ...target, message }, run.needsApproval, now);
  return true;
}

/** Moves the lead to this step, once: a run at the same moment finds it moved. */
async function claimStep(
  { db, tenantId }: OrgRun,
  lead: LeadCard,
  step: number,
): Promise<boolean> {
  const { data, error } = await db
    .from("leads")
    .update({ agent_follow_up_step: step })
    .eq("id", lead.id)
    .eq("tenant_id", tenantId)
    .eq("agent_follow_up_step", lead.agent_follow_up_step)
    .select("id");
  if (error) {
    throw new Error(`lead agent: follow-up claim: ${error.message}`);
  }
  return data.length > 0;
}
