// One text to a list of phones: a broadcast on the org's own gateway line that
// broadcast-dispatch sends in the background, one at a time.
import { z } from "npm:zod@3.25.76";
import {
  invokeBroadcastEnqueue,
  sendApprovedBroadcast,
} from "../../_shared/broadcast/start-broadcast.ts";
import type { TablesInsert } from "../../_shared/database.types.ts";
import { LIST_SEND_GAP } from "../../_shared/wa-gateway/line-slot.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { gatewayLineFor } from "./send-whatsapp-via-gateway.ts";
import { listSendRefusal } from "./single-sends-line.ts";
import { listRecipients } from "./whatsapp-list-recipients.ts";

/** List messages a line sends in a day; the rest go on from 08:00 Israel time. */
const LINE_DAILY_CAP = 100;
const MAX_PHONES = 500;

type SendWhatsappListArgs = {
  phones: Array<string>;
  message: string;
  name?: string;
  integrationId?: string;
};

/** Starts the send, or says why nothing is left to send. */
export async function executeSendWhatsappList(
  args: SendWhatsappListArgs,
  context: ToolExecutionContext,
) {
  // Direct calls wait for the org's approval rules (direct-tools/handle.ts); the
  // in-app chat has no such gate for a whole list.
  if (context.surface !== "agent_direct") {
    return {
      error: "שליחה לרשימה אפשרית רק מחיבור Claude. בצ'אט אפשר ליצור דיוור.",
    };
  }
  const parsed = inputSchema.safeParse(args);
  if (!parsed.success) {
    return { error: `צריך message, ו-phones עם 1 עד ${MAX_PHONES} מספרים` };
  }
  const input = parsed.data;
  const line = await gatewayLineFor(input.integrationId, context);
  if ("error" in line) {
    return line;
  }
  const { supabase, tenantId, actorUserId } = context;
  const refusal = await listSendRefusal(supabase, line.integrationId);
  if (refusal) {
    return { error: refusal };
  }
  const list = await listRecipients(supabase, {
    tenantId,
    integrationId: line.integrationId,
    message: input.message,
    phones: input.phones,
  });
  const skipped = {
    already_got_this_message: list.alreadyGot,
    invalid_phones: list.invalid,
  };
  if (list.phones.length === 0) {
    return { error: "לא נשאר למי לשלוח", ...skipped };
  }

  const draft: TablesInsert<"broadcasts"> = {
    tenant_id: tenantId,
    created_by: actorUserId,
    name: input.name || `שליחה לרשימה: ${input.message.slice(0, 40)}`,
    channel: "whatsapp",
    provider: "manus_wa",
    integration_id: line.integrationId,
    body_text: input.message,
    audience_filter: { source: "manual", manualContacts: list.phones },
    throttle_min_seconds: LIST_SEND_GAP.minSeconds,
    throttle_max_seconds: LIST_SEND_GAP.maxSeconds,
    line_daily_cap: LINE_DAILY_CAP,
    status: "draft",
  };
  const { data: broadcast, error } = await supabase
    .from("broadcasts")
    .insert(draft)
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  const started = await sendApprovedBroadcast(
    supabase,
    tenantId,
    broadcast.id,
    (revision) => invokeBroadcastEnqueue(supabase, broadcast.id, revision),
  );
  return {
    success: true,
    broadcast_id: broadcast.id,
    sending_to: started.recipients,
    ...skipped,
    pace: `ברקע, מרווח אקראי של 5 עד 20 שניות, עד ${LINE_DAILY_CAP} ביום לקו; היתר ממשיכים לבד למחרת מ-08:00`,
    note: "לא לשלוח שוב לאותם מספרים. מצב השליחה: list_broadcasts.",
  };
}

const inputSchema = toolInputObjectSchema.pipe(
  z.object({
    phones: z
      .array(z.union([z.string(), z.number().transform(String)]))
      .min(1)
      .max(MAX_PHONES),
    message: z.string().trim().min(1),
    name: z.string().optional().catch(undefined),
    integrationId: z.string().optional(),
  }),
);
