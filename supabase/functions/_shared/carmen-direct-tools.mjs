// Policy for calling Carmen's tools directly (carmen-tools-mcp → run-ai-agent direct_tool),
// without Carmen's LLM. Used by Claude Direct / Cursor Direct and other coding agents.
import { isDevEscalationTool } from "./dev-escalation-auth.mjs";
import { DEVICE_TOOL_NAMES } from "./carmen/device/contract.ts";

/**
 * Never exposed directly: agent spawning (loops / token burn), self-approval, messages into
 * the user's Claude projects, and the device tools, which act in a signed-in user's own browser through the extension's panel.
 */
export const DIRECT_BLOCKED_TOOLS = Object.freeze([
  "search_agent_tools",
  "delegate_to_subagent",
  "delegate_parallel",
  "get_subagent_result",
  "get_batch_results",
  "delegate_to_manus",
  "send_message_to_manus",
  "assign_task_to_cursor",
  "execute_pending_approval",
  "reject_pending_approval",
  // Speaks as the user inside their own Claude project (aios#1624).
  "contact_project",
  ...DEVICE_TOOL_NAMES,
]);

/**
 * Executed immediately inside Carmen, but sensitive (external sends, deletions, access,
 * money, agent behavior). Directly they are queued for David's approval instead.
 * Tools that already queue themselves (Meta/Google mutations, accounting, broadcasts,
 * automations, campaign schedules) are not listed: their own gate applies.
 * join_meeting_for_client runs directly: a recording bot joining a meeting the owner asked
 * about sends nothing outside, and Lilo (Claude) must join as Carmen does.
 */
export const DIRECT_APPROVAL_TOOLS = Object.freeze([
  "send_message",
  "send_whatsapp_to_staff",
  "send_message_to_campaigner",
  "send_whatsapp_via_gateway",
  "send_whatsapp_list",
  // Client reports through report_schedules (scheduled-report-worker).
  "send_report_now",
  "create_report_schedule",
  "publish_social_post",
  "reply_to_social_comment",
  "hide_social_comment",
  "delete_lead",
  "delete_task",
  "delete_automation",
  "toggle_automation",
  "delete_memory",
  "send_calendar_invite",
  "update_calendar_invite",
  "cancel_calendar_invite",
  "create_whatsapp_instance",
  "toggle_integration",
  "create_agent",
  "update_agent",
  "create_skill",
  "update_skill",
  "create_campaigner",
  "create_sales_person",
  "create_agency",
  "connect_google_ads_account",
  "connect_client_meta_ad_account",
  "create_meta_lead_form",
  "set_automation_meta_lead_form",
  "set_campaign_table_active",
  "create_finance_entry",
  // Carmen's market target alerts like an approved one (AIO-236).
  "set_market_target",
  "workshop_make_creative",
  "workshop_make_stills",
  "workshop_produce_video",
]);

const BLOCKED = new Set(DIRECT_BLOCKED_TOOLS);
const APPROVAL = new Set(DIRECT_APPROVAL_TOOLS);

/** @returns {'blocked'|'approval'|'direct'} */
export function classifyDirectTool(name) {
  const n = String(name || "");
  if (!n || BLOCKED.has(n) || isDevEscalationTool(n)) {
    return "blocked";
  }
  if (APPROVAL.has(n)) {
    return "approval";
  }
  return "direct";
}

/**
 * Tools from Carmen's catalogue that a direct caller may see.
 * @template {{ name: string }} T
 * @param {readonly T[]} allTools
 * @param {{ allowedTools?: readonly string[], disabledTools?: readonly string[], isManager?: boolean }} [options]
 * @returns {T[]}
 */
export function directToolPool(
  allTools,
  { allowedTools = [], disabledTools = [], isManager = false } = {},
) {
  return allTools.filter(
    (t) =>
      (allowedTools.length === 0 || allowedTools.includes(t.name)) &&
      !disabledTools.includes(t.name) &&
      (isManager || t.name !== "query_system_graph") &&
      classifyDirectTool(t.name) !== "blocked",
  );
}
