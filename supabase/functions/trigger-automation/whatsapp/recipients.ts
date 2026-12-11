// ---------- Multi-recipient helpers ----------
function phoneToChatId(phone: string): string {
  const clean = String(phone).replace(/\D/g, "");
  const last9 = clean.slice(-9);
  return `972${last9}@c.us`;
}

function normalizeGroupId(raw: string): string {
  const v = String(raw).trim();
  return v.includes("@g.us") ? v : `${v}@g.us`;
}

export async function resolveRecipientsToChatIds(
  supabase: any,
  recipients: Array<any>,
  data: any,
  tenantId: string,
): Promise<Array<string>> {
  const out: Array<string> = [];
  for (const r of recipients) {
    try {
      if (!r || typeof r !== "object") {
        continue;
      }
      switch (r.type) {
        case "phone_field": {
          const v = r.field ? data?.[r.field] : null;
          if (v) {
            const s = String(v).trim();
            const keyLower = String(r.field).toLowerCase();
            const isGroup =
              data?.contact_type === "group" ||
              keyLower.includes("group") ||
              s.includes("@g.us");
            out.push(isGroup ? normalizeGroupId(s) : phoneToChatId(s));
          }
          break;
        }
        case "phone_manual": {
          if (r.phone) {
            out.push(
              r.phone.includes("@g.us") ? r.phone : phoneToChatId(r.phone),
            );
          }
          break;
        }
        case "group_field": {
          const fieldKey = r.field || "group_chat_id";
          const raw = data?.[fieldKey];
          const v =
            data?.contact_type === "group" &&
            data?.group_chat_id &&
            (fieldKey === "group_id" || !raw || !String(raw).includes("@g.us"))
              ? data.group_chat_id
              : raw;
          if (v) {
            out.push(normalizeGroupId(v));
          }
          break;
        }
        case "group_manual": {
          if (r.group_id) {
            out.push(normalizeGroupId(r.group_id));
          }
          break;
        }
        case "contact_lookup": {
          if (!r.id) {
            break;
          }
          const table = r.entity === "client" ? "clients" : "leads";
          const { data: row } = await supabase
            .from(table)
            .select("phone")
            .eq("id", r.id)
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (row?.phone) {
            out.push(phoneToChatId(row.phone));
          }
          break;
        }
        case "group_lookup": {
          if (r.group_id) {
            out.push(normalizeGroupId(r.group_id));
          }
          break;
        }
      }
    } catch (e) {
      console.error("[recipients] resolve error", r, e);
    }
  }
  // Dedupe
  return Array.from(new Set(out));
}
