import type { DbClient } from "../../supabase-clients.ts";

// In groups the "כרמן" trigger comes from group MEMBERS, not from Carmen's own
// phone — and senders often arrive behind anonymous LIDs. Build a short note that
// tells the model who is known to be in this group, by cross-referencing the
// group's chat history with the tenant's team (campaigners), so Carmen recognises
// the members and attributes each speaker correctly.
export async function buildGroupRosterNote(
  supabase: DbClient,
  tenantId: string,
  groupChatId: string,
): Promise<string> {
  try {
    const { data: g } = await supabase
      .from("whatsapp_groups")
      .select("id, group_name")
      .eq("tenant_id", tenantId)
      .eq("group_chat_id", groupChatId)
      .maybeSingle();
    if (!g?.id) {
      return "";
    }

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: msgs } = await supabase
      .from("chat_messages")
      .select("sender_phone, sender_name")
      .eq("tenant_id", tenantId)
      .eq("group_id", g.id)
      .eq("direction", "inbound")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(300);

    // Dedup senders by last-9-digits (or by name when no phone survived LID anonymity).
    const seen = new Map<string, { phone: string; name: string | null }>();
    for (const m of msgs || []) {
      const digits = String(m.sender_phone || "").replace(/\D/g, "");
      const name = m.sender_name ? String(m.sender_name).trim() : null;
      const key = digits ? digits.slice(-9) : name ? `name:${name}` : "";
      if (!key) {
        continue;
      }
      const existing = seen.get(key);
      if (!existing) {
        seen.set(key, { phone: digits, name });
      } else if (!existing.name && name) {
        existing.name = name;
      }
    }
    if (seen.size === 0) {
      return "";
    }

    const { data: team } = await supabase
      .from("campaigners")
      .select("full_name, phone")
      .eq("tenant_id", tenantId)
      .limit(200);
    const teamByLast9 = new Map<string, string>();
    for (const t of team || []) {
      const d = String(t.phone || "").replace(/\D/g, "");
      const n = String(t.full_name || "").trim();
      if (d && n) {
        teamByLast9.set(d.slice(-9), n);
      }
    }

    const entries: Array<string> = [];
    for (const v of seen.values()) {
      const teamName = v.phone ? teamByLast9.get(v.phone.slice(-9)) : undefined;
      const label = teamName
        ? `${teamName} (צוות, ${v.phone})`
        : v.name
          ? v.phone
            ? `${v.name} (${v.phone})`
            : v.name
          : v.phone;
      if (label) {
        entries.push(label);
      }
      if (entries.length >= 15) {
        break;
      }
    }
    if (entries.length === 0) {
      return "";
    }

    return `\n\n[הקשר קבוצה: ההודעות כאן נשלחות על-ידי חברי הקבוצה${g.group_name ? ` "${g.group_name}"` : ""}, לא מהמספר שלך. משתתפים מוכרים לפי היסטוריית הצ'אט: ${entries.join(" · ")}. פני לדובר הנוכחי לפי שמו; אם השולח לא מזוהה — אל תנחשי זהות.]`;
  } catch (e) {
    console.error("[carmen] buildGroupRosterNote failed:", String(e));
    return "";
  }
}
