import type { DbClient } from "../../supabase-clients.ts";

// Pull recent chat background for Carmen — STRICTLY scoped to the current chat_id.
//
// - Groups: whatsapp_groups by group_chat_id=chatId → chat_messages.group_id.
// - Private: NEVER phone-scan chat_messages. Private continuity lives only in
//   carmen_whatsapp_sessions.conversation_history keyed by chat_id (e.g.
//   9725…@c.us). A 30-day sender_phone dump re-opens yesterday's private
//   thread inside today's new session and feels like context bleed.
export function backgroundChatContextMode(
  isGroup: boolean,
): "group_id" | "session_only" {
  return isGroup ? "group_id" : "session_only";
}

export async function fetchRecentChatContext(
  supabase: DbClient,
  tenantId: string,
  chatId: string,
  isGroup: boolean,
  phoneNumber?: string | null,
  maxMessages = 120,
  dayWindow = 30,
): Promise<
  Array<{ role: "user" | "assistant"; content: string; timestamp: string }>
> {
  try {
    if (backgroundChatContextMode(isGroup) === "session_only") {
      console.log(
        "[carmen] skip private background history — session chat_id only",
        {
          chatId,
          phoneTail: String(phoneNumber || "")
            .replace(/\D/g, "")
            .slice(-4),
        },
      );
      return [];
    }

    const since = new Date(
      Date.now() - dayWindow * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { data: groupRow } = await supabase
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("group_chat_id", chatId)
      .maybeSingle();
    if (!groupRow?.id) {
      return [];
    }

    const { data, error } = await supabase
      .from("chat_messages")
      .select(
        "direction, message_text, sender_name, sender_phone, created_at, group_id",
      )
      .eq("tenant_id", tenantId)
      .eq("group_id", groupRow.id)
      .gte("created_at", since)
      .not("message_text", "is", null)
      .order("created_at", { ascending: false })
      .limit(maxMessages);

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data
      .reverse() // oldest-first
      .map((m) => {
        const text = String(m.message_text || "").trim();
        if (!text) {
          return null;
        }
        const who =
          m.sender_name ||
          m.sender_phone ||
          (m.direction === "outbound" ? "צוות" : "משתמש");
        if (m.direction === "outbound") {
          return {
            role: "user" as const,
            content: `[צוות] ${who}: ${text}`,
            timestamp: m.created_at,
          };
        }
        return {
          role: "user" as const,
          content: `${who}: ${text}`,
          timestamp: m.created_at,
        };
      })
      .filter(Boolean) as Array<{
      role: "user" | "assistant";
      content: string;
      timestamp: string;
    }>;
  } catch (err) {
    console.error("[carmen] fetchRecentChatContext error", String(err));
    return [];
  }
}

// fetchRecentChatContext runs after the webhook has persisted the inbound message,
// so the current bare trigger is normally the newest "history" item. Remove that
// one occurrence before deciding whether this is genuinely the first contact.
// Otherwise every first "כרמן?" looks like a returning conversation.
export function excludeCurrentTurnFromContext(
  recentContext: Array<{ role: string; content: string; timestamp?: string }>,
  currentMessage: string,
): Array<{ role: string; content: string; timestamp?: string }> {
  const needle = (currentMessage || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!needle) {
    return recentContext;
  }

  let removed = false;
  return [...recentContext]
    .reverse()
    .filter((message) => {
      if (removed) {
        return true;
      }
      const content = String(message?.content || "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      // Group history prefixes the body with "sender: "; private history does not.
      if (content === needle || content.endsWith(`: ${needle}`)) {
        removed = true;
        return false;
      }
      return true;
    })
    .reverse();
}
