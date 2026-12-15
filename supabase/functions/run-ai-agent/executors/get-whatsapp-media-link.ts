import type { ChatReadContext } from "../chat-scope/scoped-read.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { scopedChatRead } from "../chat-scope/scoped-read.ts";
import { keepVisibleChatRows } from "../chat-scope/rows.ts";
import { withChatScopeColumns } from "../chat-scope/filters.ts";
import type { ChatScopeRow } from "../chat-scope/types.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";

type GetWhatsappMediaLinkArgs = { message_id?: string; valid_minutes?: number };

type MediaMessageRow = ChatScopeRow & { id: string; tenant_id: string };

/** The tenant's own wa_media_link takes 1..1440 minutes; an hour fits a chat reply. */
const DEFAULT_VALID_MINUTES = 60;
const MAX_VALID_MINUTES = 1440;

/**
 * get_whatsapp_media_link: a short-lived link (api.aios.co.il) to the picture or
 * file of one WhatsApp message, from any line of the caller's tenants. The
 * message must be one the caller's chat scope may read; wa_media_link checks
 * the tenant again and the wa-media function fetches and keeps the file.
 */
export async function executeGetWhatsappMediaLink(
  args: GetWhatsappMediaLinkArgs,
  context: ToolExecutionContext,
  chatRead: ChatReadContext,
) {
  const { supabase, accessibleTenantIds } = context;
  const messageId = asUuidOrNull(args.message_id);
  if (!messageId) {
    return { error: "message_id חסר או לא תקין: קחי אותו מ-get_chat_history." };
  }

  const { scope, refusal } = await scopedChatRead(chatRead, null);
  if (refusal) {
    return refusal;
  }

  const { data: rows, error } = await supabase
    .from("chat_messages")
    .select<string, MediaMessageRow>(withChatScopeColumns("id, tenant_id"))
    .eq("id", messageId)
    .in("tenant_id", accessibleTenantIds)
    .limit(1);
  if (error) {
    throw error;
  }
  const [message] = await keepVisibleChatRows(
    supabase,
    rows,
    scope,
    accessibleTenantIds,
  );
  if (!message) {
    return { error: "ההודעה לא נמצאה, או שאין לך גישה לצ'אט שלה." };
  }

  const validMinutes = Math.min(
    Math.max(
      Math.trunc(Number(args.valid_minutes) || DEFAULT_VALID_MINUTES),
      1,
    ),
    MAX_VALID_MINUTES,
  );
  const { data: url, error: linkError } = await supabase.rpc("wa_media_link", {
    p_tenant_id: message.tenant_id,
    p_message_id: messageId,
    p_valid_minutes: validMinutes,
  });
  if (linkError) {
    throw linkError;
  }
  return {
    url,
    valid_minutes: validMinutes,
    note: "הקישור פותח את הקובץ המקורי. אם אין בהודעה מדיה הוא יחזיר שגיאה.",
  };
}
