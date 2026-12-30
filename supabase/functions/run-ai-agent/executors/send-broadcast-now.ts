import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import { listSendRefusal } from "./single-sends-line.ts";

export async function executeSendBroadcastNow(
  args: SendBroadcastNowArgs,
  context: ToolExecutionContext,
) {
  const input = sendBroadcastNowInputSchema.parse(args);

  const { supabase, tenantId, agentId, actorUserId } = context;

  const { data: bc, error: bcErr } = await supabase
    .from("broadcasts")
    .select("id, name, status, tenant_id, integration_id")
    .eq("id", input.broadcast_id)
    .eq("tenant_id", tenantId)
    .single();
  if (bcErr || !bc) {
    throw new Error("דיוור לא נמצא");
  }
  const refusal = await listSendRefusal(supabase, bc.integration_id);
  if (refusal) {
    throw new Error(refusal);
  }
  if (!["draft", "scheduled"].includes(bc.status)) {
    throw new Error(`אי אפשר לשלוח דיוור בסטטוס ${bc.status}`);
  }
  const { data: aq, error: aqErr } = await supabase
    .from("agent_approval_queue")
    .insert({
      tenant_id: tenantId,
      agent_id: agentId || null,
      requested_by: actorUserId,
      action_type: "send_broadcast_now",
      title: `שליחת דיוור: ${bc.name}`,
      description: "שליחת דיוור WhatsApp מיידית",
      tool_name: "send_broadcast_now",
      tool_input: { broadcast_id: bc.id },
      status: "pending",
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (aqErr) {
    throw aqErr;
  }
  return {
    pending_approval: true,
    approval_id: aq.id,
    summary: `שליחת דיוור "${bc.name}" מיידית לכל הנמענים.`,
    instruction_for_carmen:
      "הצג סיכום ובקש אישור. אחרי אישור — קרא ל-execute_pending_approval.",
  };
}

type SendBroadcastNowArgs = { broadcast_id: string };

const sendBroadcastNowInputSchema = toolInputObjectSchema.pipe(
  z.object({
    broadcast_id: z.string({ required_error: "broadcast_id is required" }),
  }),
);
