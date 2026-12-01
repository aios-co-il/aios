// What a run-ai-agent request may say about who is calling (AIO-230).
//
// Carmen resolves the caller from lead_data.phone (phone → campaigners → profiles),
// and that match wins over the JWT user. Approvals are bound to that identity and
// gated on its role, so a signed-in browser user must not be able to name a phone,
// a WhatsApp chat to deliver to, or the whatsapp surface. Only service callers set
// them: runCarmenAI (WhatsApp webhooks), trigger-automation and run-agent-task.
// The browser never sends these fields; every in-app surface is internal_chat, aios
// or task.

import { ORG_PERSONA_FIELD } from "../_shared/carmen/persona-runtime.ts";

/** Request fields only service-to-service callers may set. */
export const SERVICE_ONLY_RUN_FIELDS: ReadonlyArray<string> = Object.freeze([
  // Per-task engine override (agent_tasks.engine_model).
  "model_override",
  // Admin-authored per-automation Carmen instructions.
  "carmen_automation",
  // Caller identity: lead_data.phone resolves the campaigner Carmen acts for.
  "lead_data",
  // WhatsApp delivery target for subagent results and reminders.
  "wa_notify",
  "wa_chat_scope",
  // The personal WhatsApp line's owner, whose agent character Carmen speaks as (AIO-576).
  "persona_user_id",
  // The turn arrived on the org's main WhatsApp line: Carmen speaks as the org's character (AIO-654).
  ORG_PERSONA_FIELD,
  // The automation a run logs to and counts as (AIO-661): trigger-automation names its own.
  "automation_id",
]);

/**
 * Bind a run-ai-agent request body to the verified caller, in place.
 * A user JWT always runs as that user, without the service-only fields, and never
 * on the whatsapp surface. Service callers keep the body as sent.
 */
export function bindRunAgentCaller(
  body: Record<string, unknown>,
  auth: { kind: "user" | "service"; userId: string | null } | null,
): Record<string, unknown> {
  if (!body || typeof body !== "object") {
    return body;
  }

  if (auth?.kind === "service") {
    return body;
  }

  body.user_id = auth?.kind === "user" ? auth.userId : null;
  for (const field of SERVICE_ONLY_RUN_FIELDS) {
    delete body[field];
  }

  if (body.surface === "whatsapp") {
    body.surface = "internal_chat";
  }

  return body;
}

/**
 * The phone run-ai-agent resolves the caller from (phone → campaigner → profile),
 * which wins over user_id. Only lead_data.phone counts; contact_phone is lead
 * context that trigger-automation keeps for runs that act for no phone (AIO-241).
 */
export function runCallerPhone(
  body: Record<string, unknown> | null | undefined,
): string | null {
  const lead = body?.lead_data;
  const phone =
    lead && typeof lead === "object" && "phone" in lead ? lead.phone : null;
  if (phone === null || phone === undefined) {
    return null;
  }

  const text = String(phone).trim();
  return text ? text : null;
}
