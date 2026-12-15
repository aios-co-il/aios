import type { DbClient } from "../../supabase-clients.ts";
import { readCarmenConfig } from "../../carmen-config.ts";

export const DUAL_CARMEN_SKIP = "SKIP_OTHER_CARMEN";

// A WhatsApp group can host Carmen bots of more than one tenant (e.g. MC + DMM),
// each receiving the same event via her own gateway instance — without
// arbitration both would answer. Returns the OTHER tenants claiming this group
// in an active carmen trigger, plus whether WE are the deterministic "primary"
// (lowest tenant_id) for content-free turns like a bare greeting.
export async function findDualCarmenClaims(
  supabase: DbClient,
  tenantId: string,
  groupChatId: string,
): Promise<{
  others: Array<{ tenant_id: string; name: string }>;
  iAmPrimary: boolean;
}> {
  try {
    const { data } = await supabase
      .from("automation_flow_steps")
      .select("tenant_id, configuration")
      .eq("step_type", "trigger")
      .eq("action_type", "carmen_whatsapp_session")
      .neq("tenant_id", tenantId);
    const claimIds: Array<string> = [];
    const openCandidates: Array<string> = [];
    for (const r of data || []) {
      const stepCfg = readCarmenConfig(r?.configuration);
      const g = stepCfg.carmen_allowed_group_ids;
      if (Array.isArray(g) && g.includes(groupChatId)) {
        if (!claimIds.includes(r.tenant_id)) {
          claimIds.push(r.tenant_id);
        }
      } else if (
        stepCfg.carmen_open_member_groups === true &&
        !openCandidates.includes(r.tenant_id)
      ) {
        openCandidates.push(r.tenant_id);
      }
    }
    // Open-member-groups tenants claim a group by MEMBERSHIP, not by allow-list:
    // a whatsapp_groups row for this chat id is the evidence their Carmen sits here.
    const openUnclaimed = openCandidates.filter((t) => !claimIds.includes(t));
    if (openUnclaimed.length > 0) {
      const { data: wg } = await supabase
        .from("whatsapp_groups")
        .select("tenant_id")
        .eq("group_chat_id", groupChatId)
        .in("tenant_id", openUnclaimed);
      for (const w of wg || []) {
        if (!claimIds.includes(w.tenant_id)) {
          claimIds.push(w.tenant_id);
        }
      }
    }
    if (claimIds.length === 0) {
      return { others: [], iAmPrimary: true };
    }
    const { data: tenants } = await supabase
      .from("tenants")
      .select("id, name")
      .in("id", claimIds);
    const others = (tenants || []).map((t) => ({
      tenant_id: t.id,
      name: t.name,
    }));
    const iAmPrimary = [tenantId, ...claimIds].sort()[0] === tenantId;
    return { others, iAmPrimary };
  } catch (e) {
    console.error(
      "[carmen] findDualCarmenClaims failed (treating as sole owner):",
      String(e),
    );
    return { others: [], iAmPrimary: true };
  }
}

// Arbitration note appended to the model input in dual-Carmen groups. The model
// answers only org-relevant messages and emits the skip sentinel otherwise.
export function buildDualCarmenNote(
  myTenantName: string,
  otherNames: Array<string>,
): string {
  return `\n\n[הנחיית מערכת — בקבוצה זו פעילה גם כרמן של ${otherNames.join(" ו-")} בנוסף אלייך (כרמן של ${myTenantName}). עני אך ורק אם ההודעה נוגעת לארגון שלך — לקוחות, קמפיינים, אנשים או נושאים של ${myTenantName}. אם ההודעה שייכת לארגון האחר, מופנית לכרמן שלו, או שאין דרך לדעת בוודאות ואת לא הנמענת הטבעית — השיבי בדיוק את המחרוזת ${DUAL_CARMEN_SKIP} ותו לא.]`;
}
