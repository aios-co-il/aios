// Single sends a Claude starts keep the same random gap as a list send, so a
// loop of them does not leave the line at a fixed fast pace.
import {
  LIST_SEND_GAP,
  waitForLineSlot,
  type Sleep,
} from "../../_shared/wa-gateway/line-slot.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Longest a call waits for the line, well inside an MCP client's timeout. */
const MAX_WAIT_MS = 40_000;

/**
 * Waits for the line's turn before a direct call's send. An error when the line
 * is busy for longer; an approved send goes out anyway, since a failed one
 * would lose its approval.
 */
export async function waitForDirectSend(
  { supabase, surface, approval }: ToolExecutionContext,
  integrationId: string,
  sleep?: Sleep,
): Promise<{ error: string } | null> {
  if (surface !== "agent_direct") {
    return null;
  }
  try {
    const ready = await waitForLineSlot(
      supabase,
      integrationId,
      LIST_SEND_GAP,
      MAX_WAIT_MS,
      sleep,
    );
    if (ready || approval.approvalId) {
      return null;
    }
  } catch (cause) {
    console.error("[gateway] line slot failed; sending without it:", cause);
    return null;
  }
  return {
    error:
      "הקו עסוק בשליחות אחרות וההודעה לא נשלחה. לאותה הודעה לכמה אנשים יש send_whatsapp_list, ולהודעה אחת אפשר לנסות שוב בעוד דקה.",
  };
}
