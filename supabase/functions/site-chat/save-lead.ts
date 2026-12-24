import type { DbClient } from "../_shared/supabase-clients.ts";
import { alertOwner } from "./alert.ts";
import { readyLead, sendLead, transcriptText } from "./lead.ts";
import type { LiloAnswer } from "./llm.ts";
import type { ChatTurn } from "./request.ts";
import { claimLead, finishLead, loadMessages } from "./store.ts";

/** The first line of a repeat visitor's notes, so the card says how he came back. */
export const RETURNING_NOTE = "ליד חוזר: פנה שוב דרך צ'אט לילו באתר.";

/**
 * Sends the conversation's lead the first time Lilo's answer carries a usable one. A phone that
 * already came through the chat is a returning lead: webhook-lead-intake updates that lead (tag,
 * first source, the new transcript under a returning note) instead of adding a second card, and
 * the owner gets no second alert. A new phone alerts the owner while the org is under its daily
 * alert cap. A refused claim (too many from one IP) is logged; a failed send frees the claim so
 * the next turn retries; a failed alert is logged. Returns the lead's id, or null when no lead
 * came of this turn.
 */
export async function saveLeadOnce(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  turn: ChatTurn,
  answer: LiloAnswer,
): Promise<string | null> {
  const lead = readyLead(answer.lead);
  if (!lead) {
    return null;
  }
  const claim = await claimLead(db, tenantId, sessionId, lead.phone);
  const returning = claim.status === "duplicate";
  if (claim.status !== "ok" && !returning) {
    if (claim.status !== "already") {
      console.warn(`site-chat lead ${claim.status} session=${sessionId}`);
    }
    return null;
  }
  let leadId: string | null;
  try {
    const transcript = transcriptText(
      await loadMessages(db, tenantId, sessionId, 200),
    );
    leadId = await sendLead(
      tenantId,
      lead,
      returning ? `${RETURNING_NOTE}\n\n${transcript}` : transcript,
      turn.page,
      {
        fetch,
        supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
        crmIntakeSecret: Deno.env.get("WEBHOOK_LEAD_INTAKE_SECRET") ?? "",
      },
    );
  } catch (error) {
    await finishLead(db, tenantId, sessionId, null, false);
    console.error(
      `site-chat lead failed session=${sessionId}:`,
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
  await finishLead(db, tenantId, sessionId, leadId, true);
  console.log(
    `site-chat lead ${returning ? "returning" : "sent"} session=${sessionId} lead=${leadId}`,
  );
  if (returning || !claim.alert) {
    if (!returning) {
      console.warn(
        `site-chat lead alert skipped: daily cap session=${sessionId}`,
      );
    }
    return leadId ?? "";
  }
  await alertOwner(db, tenantId, lead).catch((error) =>
    console.error(
      "site-chat lead alert failed:",
      error instanceof Error ? error.message : String(error),
    ),
  );
  return leadId ?? "";
}
