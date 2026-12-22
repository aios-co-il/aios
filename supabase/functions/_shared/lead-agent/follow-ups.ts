import { loadMessages, sentAt, type MessageRow } from "./conversation.ts";
import { deliver, type DeliveryResult } from "./deliver.ts";
import { cardAllowsFollowUp, someoneWrote } from "./eligibility.ts";
import { firstMessageText } from "./greeting.ts";
import { LEAD_COLUMNS, type LeadCard } from "./lead.ts";
import { deliveryTo, type OrgRun } from "./org-run.ts";
import {
  dueFollowUp,
  FIRST_FOLLOW_UP_MS,
  FOLLOW_UP_WINDOW_MS,
  LAST_FOLLOW_UP,
} from "./schedule.ts";

/**
 * Writes again to leads who never answered the agent's first message, at most `limit` attempts. The
 * clock starts when the first message really went out, so one still waiting for approval, or never
 * approved, gets no follow-up. It stops for good once the lead answers, a person writes to the lead
 * from AIOS, or a meeting is set; a lead a person moved to another stage is left alone.
 */
export async function sendFollowUps(
  run: OrgRun,
  limit: number,
): Promise<Array<DeliveryResult>> {
  const tried: Array<DeliveryResult> = [];
  for (const lead of await silentLeads(run)) {
    if (tried.length >= limit) {
      break;
    }
    const result = cardAllowsFollowUp(run.rules, lead)
      ? await followUp(run, lead)
      : null;
    if (result) {
      tried.push(result);
    }
  }
  return tried;
}

/** Leads the agent wrote to in the last days whose follow-ups are not over. */
async function silentLeads(run: OrgRun): Promise<Array<LeadCard>> {
  const { data, error } = await run.db
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("tenant_id", run.tenantId)
    .is("archived_at", null)
    .is("meeting_date", null)
    .in("status", run.rules.untouchedStages)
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

/** Sends the lead the follow-up that is due now; null when none is. */
async function followUp(
  run: OrgRun,
  lead: LeadCard,
): Promise<DeliveryResult | null> {
  const { db, tenantId, automation, now } = run;
  // The first message goes out at this moment or later, so most leads need no chat read.
  const claimedAt = Date.parse(lead.agent_first_message_at ?? "");
  if (!lead.phone || now - claimedAt < FIRST_FOLLOW_UP_MS) {
    return null;
  }
  const messages = await loadMessages(
    db,
    { tenantId, integrationId: automation.line.id, phone: lead.phone },
    now,
  );
  const before = lead.agent_follow_up_step;
  if (someoneWrote(messages)) {
    await moveStep(run, lead.id, before, LAST_FOLLOW_UP);
    return null;
  }
  const step = dueStep(run, messages, before);
  const text = step && automation.followUps[step - 1];
  const target = text ? await deliveryTo(run, lead) : null;
  if (
    !step ||
    !text ||
    !target ||
    !cardAllowsFollowUp(run.rules, target.lead) ||
    !(await moveStep(run, lead.id, before, step))
  ) {
    return null;
  }
  const message = firstMessageText(text, target.lead.contact_name);
  const delivery = { ...target, message };
  return await deliver("follow_up", delivery, run.needsApproval, now, () =>
    releaseStep(run, lead.id, step, before),
  );
}

/** The follow-up due by when the messages went out; null before the first one did. */
function dueStep(
  { automation, now }: OrgRun,
  messages: Array<MessageRow>,
  done: number,
): number | null {
  if (messages.length === 0) {
    return null;
  }
  const times = messages.map(sentAt);
  const sent = {
    done,
    firstSentAt: Math.min(...times),
    lastSentAt: Math.max(...times),
  };
  return dueFollowUp(automation.followUps, sent, now);
}

/** Moves the lead from one step to another, once: a run at the same moment finds it moved. */
async function moveStep(
  { db, tenantId }: OrgRun,
  leadId: string,
  from: number,
  to: number,
): Promise<boolean> {
  const { data, error } = await db
    .from("leads")
    .update({ agent_follow_up_step: to })
    .eq("id", leadId)
    .eq("tenant_id", tenantId)
    .eq("agent_follow_up_step", from)
    .select("id");
  if (error) {
    throw new Error(`lead agent: follow-up claim: ${error.message}`);
  }
  return data.length > 0;
}

/** Moves the step back after the draft could not be queued. */
async function releaseStep(
  run: OrgRun,
  leadId: string,
  step: number,
  before: number,
): Promise<void> {
  await moveStep(run, leadId, step, before).catch((error) =>
    console.error("[lead-agent] follow-up claim not released", {
      leadId,
      error: String(error),
    }),
  );
}
