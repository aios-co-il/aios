export function textToHtml(body: string): string {
  return body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
}

function parseEmailList(raw: string): Array<string> {
  return String(raw || "")
    .split(/[,;\s]+/)
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v.includes("@"));
}

export async function resolveEmailRecipients(
  supabase: any,
  recipients: Array<any>,
  data: any,
  tenantId: string,
): Promise<Array<string>> {
  const out: Array<string> = [];
  for (const r of recipients || []) {
    try {
      if (!r || typeof r !== "object") {
        continue;
      }
      switch (r.type) {
        case "email_field": {
          const v = r.field ? data?.[r.field] : null;
          if (v) {
            out.push(...parseEmailList(String(v)));
          }
          break;
        }
        case "email_manual": {
          if (r.email) {
            out.push(...parseEmailList(r.email));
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
            .select("email")
            .eq("id", r.id)
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (row?.email) {
            out.push(...parseEmailList(row.email));
          }
          break;
        }
      }
    } catch (e) {
      console.error("[email-recipients] resolve error", r, e);
    }
  }
  return Array.from(new Set(out));
}
