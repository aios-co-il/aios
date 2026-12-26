import { createMarketingWorkItem } from "../_shared/marketing-work-item.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { QuestionSet } from "./config.ts";
import { KNOWN_LABELS } from "./prompt.ts";
import { handOffToMarketing } from "./handoff.ts";
import { openLeadWorkItem } from "./lead-work-item.ts";
import type { OnboardingLink } from "./store.ts";

/**
 * The answers as text for the client's or lead's card: what he told Lilo on the site first (so a
 * question the bot skipped because of it isn't lost), then each question and its answer.
 */
export function answersText(
  set: QuestionSet,
  answers: Record<string, string>,
  known: Record<string, string> = {},
): string {
  const lines = ["שיחת אונבורדינג: תשובות בעל העסק", ""];
  const knownLines = Object.entries(KNOWN_LABELS)
    .filter(([key]) => known[key]?.trim())
    .map(([key, label]) => `${label}: ${known[key].trim()}`);
  if (knownLines.length > 0) {
    lines.push("## מה שסיפר לפני השיחה", ...knownLines, "");
  }
  let section = "";
  for (const q of set.questions) {
    if (q.section && q.section !== section) {
      section = q.section;
      lines.push(`## ${section}`);
    }
    lines.push(`${q.text}\n${answers[q.key]?.trim() || "(לא נענתה)"}`, "");
  }
  // Answers to questions no longer in the set (a link open when the set changed) still reach the card.
  const keys = new Set(set.questions.map((q) => q.key));
  const earlier = Object.entries(answers).filter(
    ([key, answer]) => !keys.has(key) && answer?.trim(),
  );
  if (earlier.length > 0) {
    lines.push("## תשובות לשאלות קודמות");
    lines.push(
      ...earlier.map(([key, answer]) => `${key}: ${answer.trim()}`),
      "",
    );
  }
  return lines.join("\n").trim();
}

/** What the marketing team is asked to do with a client's answers. */
const MARKETING_INSTRUCTIONS =
  "לקוח חדש סיים שיחת אונבורדינג. לבנות ממנה בריף ותוכנית הצמחה x10 לפי הסקיל client-onboarding-plan, ולהחזיר לאישור לפני שליחה ללקוח.";

/**
 * Marks the link done once (only the call that flips it open → done goes on), then writes the
 * answers to the client's or lead's card and, for a client, opens a marketing work item for the
 * copy department. Then, in the background, the whole conversation goes to the org's marketing
 * onboarding thread, so the visitor's last reply never waits on it. Every id comes from the link
 * row. Returns false when another turn finished it.
 */
export async function finishOnboarding(
  db: DbClient,
  link: OnboardingLink,
  set: QuestionSet,
  answers: Record<string, string>,
): Promise<boolean> {
  const { data: flipped, error } = await db
    .from("onboarding_links")
    .update({ status: "done", completed_at: new Date().toISOString() })
    .eq("tenant_id", link.tenantId)
    .eq("id", link.id)
    .eq("status", "open")
    .select("id");
  if (error) {
    throw new Error(`finish failed: ${error.message}`);
  }
  if (!flipped?.length) {
    return false;
  }

  const content = answersText(set, answers, link.known);
  const clientId = link.clientId ?? (await convertedClientId(db, link));
  if (clientId) {
    await saveClientCard(db, link, clientId, content);
  } else if (link.leadId) {
    await saveLeadCard(db, link, content);
  }
  const handoff = handOffToMarketing(db, link, content);
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
    EdgeRuntime.waitUntil(handoff);
  } else {
    await handoff;
  }
  return true;
}

/**
 * The client a lead's link belongs to now: a lead that became a client while the link was open
 * gets its answers on the client's card. Null for a client's link or a lead that is still a lead.
 */
async function convertedClientId(
  db: DbClient,
  link: OnboardingLink,
): Promise<string | null> {
  if (!link.leadId) {
    return null;
  }
  const { data, error } = await db
    .from("leads")
    .select("client_id")
    .eq("tenant_id", link.tenantId)
    .eq("id", link.leadId)
    .maybeSingle();
  if (error) {
    console.error(`onboarding-chat lead lookup failed: ${error.message}`);
    return null;
  }
  return data?.client_id ?? null;
}

/** The answers on the client's card, and a marketing work item with them as its brief. */
async function saveClientCard(
  db: DbClient,
  link: OnboardingLink,
  clientId: string,
  content: string,
): Promise<void> {
  const { error } = await db.from("client_updates").insert({
    tenant_id: link.tenantId,
    client_id: clientId,
    content,
    source: "onboarding_chat",
    source_ref: link.id,
    update_type: "onboarding",
    user_id: link.createdBy,
  });
  if (error) {
    throw new Error(`client update failed: ${error.message}`);
  }
  const item = await createMarketingWorkItem(db, {
    tenantId: link.tenantId,
    clientId,
    title: "תוכנית אונבורדינג והצמחה x10",
    brief: content,
    department: "copy",
    content_type: "onboarding_plan",
    instructions: MARKETING_INSTRUCTIONS,
    intakeSource: "onboarding_chat",
    createdBy: link.createdBy,
  });
  if ("error" in item) {
    console.error(`onboarding-chat work item: ${item.error}`);
    return;
  }
  await db
    .from("onboarding_links")
    .update({ work_item_id: item.item_id })
    .eq("tenant_id", link.tenantId)
    .eq("id", link.id);
}

/**
 * The answers on the lead's card, and a marketing work item with them as its brief. The lead was
 * found through the link, so it is the link's org.
 */
async function saveLeadCard(
  db: DbClient,
  link: OnboardingLink,
  content: string,
): Promise<void> {
  const { error } = await db.from("lead_updates").insert({
    lead_id: link.leadId as string,
    content,
    user_id: link.createdBy,
  });
  if (error) {
    throw new Error(`lead update failed: ${error.message}`);
  }
  await openLeadWorkItem(db, link, content);
}
