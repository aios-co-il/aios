import type { GetLatestCampaignPulseArgs } from "./pulse-inputs.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** The campaigner a pulse is asked for, and the clients assigned to them. */
export type PulseCampaignerScope = {
  campaignerName: string;
  clientIds: Array<string>;
};

/** What get_latest_campaign_pulse answers when the campaigner is unclear. */
export type PulseCampaignerRefusal = {
  error: "campaigner_not_found" | "campaigner_ambiguous";
  message: string;
  candidates?: Array<string>;
};

/**
 * Resolves campaigner_id or campaigner_name to one campaigner of the caller's
 * tenants and their client_team clients, the dashboard's campaigner filter.
 * Returns null when the args name no campaigner.
 */
export async function resolvePulseCampaignerScope(
  args: GetLatestCampaignPulseArgs,
  { supabase, accessibleTenantIds }: ToolExecutionContext,
): Promise<PulseCampaignerScope | PulseCampaignerRefusal | null> {
  const campaignerId = args.campaigner_id?.trim();
  const campaignerName = args.campaigner_name?.trim();
  if (!campaignerId && !campaignerName) {
    return null;
  }

  let query = supabase
    .from("campaigners")
    .select("id, full_name")
    .in("tenant_id", accessibleTenantIds);
  query = campaignerId
    ? query.eq("id", campaignerId)
    : query.ilike("full_name", `%${escapeLike(campaignerName ?? "")}%`);
  const { data: campaigners, error } = await query.limit(20);
  if (error) {
    throw error;
  }

  const picked = pickCampaigner(campaigners ?? [], campaignerName);
  if ("error" in picked) {
    return picked;
  }
  return {
    campaignerName: picked.full_name || campaignerName || "",
    clientIds: await assignedClientIds(supabase, picked.id),
  };
}

type CampaignerRow = { id: string; full_name: string | null };

/** One match, an exact name among several, or a refusal listing the names. */
function pickCampaigner(
  rows: Array<CampaignerRow>,
  name: string | undefined,
): CampaignerRow | PulseCampaignerRefusal {
  if (!rows.length) {
    return {
      error: "campaigner_not_found",
      message: `לא נמצא קמפיינר בשם "${name ?? ""}". אפשר לבדוק את השם ב-list_campaigners.`,
    };
  }
  const exact = rows.filter(
    (row) =>
      (row.full_name || "").trim().toLocaleLowerCase("he") ===
      (name || "").toLocaleLowerCase("he"),
  );
  if (rows.length === 1 || exact.length === 1) {
    return rows.length === 1 ? rows[0] : exact[0];
  }
  const candidates = rows.map((row) => row.full_name || row.id);
  return {
    error: "campaigner_ambiguous",
    message: `יש כמה קמפיינרים שמתאימים ל-"${name ?? ""}": ${candidates.join(", ")}. שאלי את המשתמש לאיזה מהם הוא מתכוון.`,
    candidates,
  };
}

/** The clients client_team assigns to the campaigner. */
async function assignedClientIds(
  supabase: ToolExecutionContext["supabase"],
  campaignerId: string,
): Promise<Array<string>> {
  const { data, error } = await supabase
    .from("client_team")
    .select("client_id")
    .eq("campaigner_id", campaignerId);
  if (error) {
    throw error;
  }
  return (data ?? []).map((link) => link.client_id).filter(Boolean);
}

/** A name is matched as text: % and _ in it are not wildcards. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
