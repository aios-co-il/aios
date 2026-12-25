import { resolveLeadPipelineStageKey } from "../../_shared/lead-pipeline-stage.ts";
import { sendTargetFor } from "../chat-scope/send-target.ts";
import { updateLeadStatusInputSchema } from "../executors/lead-tools/update-lead-status.ts";
import { gatewayLineFor } from "../executors/send-whatsapp-via-gateway.ts";
import { fileLines } from "../approvals/file-lines.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** What the approver reads, and the exact input that runs after the approval. */
export type OutboundAction = {
  title: string;
  description: string;
  input: Record<string, unknown>;
};

type Describe = (
  args: Record<string, unknown>,
  context: ToolExecutionContext,
) => Promise<OutboundAction | { error: string }>;

const DESCRIBE: Readonly<Record<string, Describe>> = {
  send_message: describeMessage,
  send_whatsapp_via_gateway: describeGatewayMessage,
  update_lead_status: describeStatusChange,
};

/**
 * Whether the org's switch covers this call. send_message to a group or a free
 * phone is left to the tool, which refuses it outside carmen-tools-mcp: queued, it
 * would run as a direct call and go out in David's name.
 */
export function waitsForOrgApproval(
  name: string,
  args: Record<string, unknown>,
): boolean {
  if (name === "send_message") {
    return args.contact_type !== "group" && args.contact_type !== "phone";
  }
  return Object.hasOwn(DESCRIBE, name);
}

/**
 * Looks the target up with the caller's own scope, since the approved call runs
 * without the chat it came from. A target the caller cannot reach is not queued.
 */
export function describeOutboundAction(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): Promise<OutboundAction | { error: string }> {
  return DESCRIBE[context.name](args, context);
}

async function describeMessage(
  args: Record<string, unknown>,
  { supabase, accessibleTenantIds }: ToolExecutionContext,
) {
  const { phone, contactName } = await sendTargetFor(
    supabase,
    args.contact_type,
    args.contact_id,
    accessibleTenantIds,
  );
  if (!phone) {
    return { error: "לא נמצא מספר טלפון" };
  }
  return {
    title: `שליחת וואטסאפ אל ${contactName || phone}`,
    description: String(args.message_text ?? ""),
    input: args,
  };
}

/** Pins the line now, so the approved message leaves from the line it was approved for. */
async function describeGatewayMessage(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
) {
  const line = await gatewayLineFor(args.integrationId, context);
  if ("error" in line) {
    return line;
  }
  return {
    title: `שליחת וואטסאפ אל ${String(args.phone ?? "")}`,
    description: [args.message ?? "", ...fileLines(args.files)].join("\n"),
    input: { ...args, integrationId: line.integrationId },
  };
}

async function describeStatusChange(
  args: Record<string, unknown>,
  { supabase, tenantId }: ToolExecutionContext,
) {
  const input = updateLeadStatusInputSchema.parse(args);
  const { data: lead, error } = await supabase
    .from("leads")
    .select("company_name, contact_name")
    .eq("id", input.lead_id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!lead) {
    return { error: "הליד לא נמצא" };
  }
  const stage = await resolveLeadPipelineStageKey(
    supabase,
    tenantId,
    input.status,
  );
  if (!stage.ok) {
    return { error: "לא נמצאו שלבי לידים פעילים בארגון" };
  }

  const name = lead.contact_name || lead.company_name;
  const status = stage.usedFallback ? stage.stageKey : input.status;
  return {
    title: `שינוי סטטוס הליד ${name} ל-${status}`,
    description: `הסטטוס של ${name} ישתנה ל-${status}`,
    input: { lead_id: input.lead_id, status: stage.stageKey },
  };
}
