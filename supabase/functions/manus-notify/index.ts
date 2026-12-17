import type { DbClient } from "../_shared/supabase-clients.ts";
import { sendViaActionStep } from "./sendNotification.ts";
import { corsHeaders, json } from "./response.ts";
// manus-notify — lets Manus (running autonomously) push a guaranteed
// WhatsApp update when it finishes a task, independent of Carmen's
// live session.
//
// Mirrors claude-notify — same recipient resolution (never cross-tenant
// owner fallback, never a group chat whose session row stores the
// recipient's phone as last speaker). Pulse/notify is always 1:1.
//
// Auth (fails closed, AIO-239): Bearer MANUS_MCP_BEARER (manus-mcp's shared
// secret) or this project's service-role key; only the latter when it is unset.
//
// Body: { tenant_id, message, chat_id? }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { loadNotifyReportRecipients } from "../_shared/carmen-report-recipients/load.ts";
import {
  normalizeNotifyPhone,
  pickNotifyDelivery,
  resolveCarmenNotifyTarget,
} from "../_shared/carmen-notify-target.ts";
import type { Database } from "../_shared/database.types.ts";
import { readNotifyRequest } from "./notificationRequest.ts";
import { authorizeSecretOrServiceRole } from "../_shared/auth/edge-caller-auth.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "POST only" }, 405);
  }

  const auth = authorizeSecretOrServiceRole({
    authorization: req.headers.get("Authorization"),
    secret: Deno.env.get("MANUS_MCP_BEARER"),
    serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!auth.ok) {
    console.warn("[manus-notify] refused: no valid bearer");
    return json({ error: "unauthorized" }, 401);
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const parsed = readNotifyRequest(rawBody);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join("."));
    console.warn("[manus-notify] invalid request fields", fields);
    return json({ error: "Invalid notification request", fields }, 400);
  }
  const { tenant_id: tenantId, message } = parsed.data;
  const explicitChatId = parsed.data.chat_id?.trim() || null;

  if (!tenantId || !message) {
    return json({ error: "tenant_id and message are required" }, 400);
  }

  const sb = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // A failed report-list read leaves the staff chain below to decide; each
  // response flags the bypass (JSON drops the field when the list was read).
  const [reportList, { data: sessions }, { data: campaigners }] =
    await Promise.all([
      loadNotifyReportRecipients(sb, tenantId, "manus-notify"),
      sb
        .from("carmen_whatsapp_sessions")
        .select(
          "chat_id, phone, sender_name, connection_user_id, automation_id, last_message_at",
        )
        .eq("tenant_id", tenantId)
        .neq("phone", "")
        .order("last_message_at", { ascending: false })
        .limit(40),
      sb
        .from("campaigners")
        .select("full_name, phone, role, active")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .limit(200),
    ]);

  const staff = (campaigners || [])
    .filter((c) => !!normalizeNotifyPhone(c.phone))
    .map((c) => ({
      phone: c.phone,
      full_name: c.full_name,
      role: Array.isArray(c.role) ? (c.role[0] ?? null) : (c.role ?? null),
    }));

  const target = resolveCarmenNotifyTarget({
    preferredPhone: explicitChatId,
    reportRecipients: reportList.recipients,
    sessions: (sessions || []).map((s) => ({
      chat_id: s.chat_id,
      phone: s.phone,
      sender_name: s.sender_name,
      updated_at: s.last_message_at,
    })),
    staff,
  });

  if (target.source === "none" || !target.phone) {
    return json({
      ok: false,
      sent: false,
      reason:
        target.reason ||
        "no resolvable Carmen WhatsApp recipient for this tenant",
      source: target.source,
      report_recipients_unavailable: reportList.unavailable || undefined,
    });
  }

  const delivery = pickNotifyDelivery(sessions || [], target);
  const bridgeSession = delivery.bridgeSession;

  if (!bridgeSession?.automation_id) {
    return json({
      ok: false,
      sent: false,
      reason: "no Carmen WhatsApp automation/session bridge for this tenant",
      source: target.source,
      chat_id: delivery.chatId,
      report_recipients_unavailable: reportList.unavailable || undefined,
    });
  }

  const step = await loadNotificationStep(sb, bridgeSession.automation_id);
  const sent = step
    ? await sendViaActionStep(sb, {
        step,
        tenantId,
        connectionUserId: bridgeSession.connection_user_id || "",
        chatId: delivery.chatId,
        phoneNumber: delivery.phoneNumber,
        isGroup: false,
        message,
      })
    : false;

  return json({
    ok: sent,
    sent,
    chat_id: delivery.chatId,
    phone: delivery.phoneNumber,
    contact_name: target.contactName,
    source: target.source,
    report_recipients_unavailable: reportList.unavailable || undefined,
  });
});

/** Read the same first notification action after the handler selects its tenant session. */
async function loadNotificationStep(sb: DbClient, automationId: string) {
  const { data: steps } = await sb
    .from("automation_flow_steps")
    .select("action_type, configuration, created_at")
    .eq("automation_id", automationId)
    .eq("step_type", "action")
    .in("action_type", [
      "send_manus_message",
      "send_greenapi_message",
      "send_green_api_message",
    ])
    .order("created_at", { ascending: true })
    .limit(1);

  return steps?.[0];
}
