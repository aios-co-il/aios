import type { RecordingRow } from "./types.ts";

export type SummaryTarget = {
  targetType: "client" | "lead" | "campaigner" | "agency";
  targetId: string;
  targetName: string;
};

/** Picks where the meeting summary is filed for this recording's assignment. */
// deno-lint-ignore no-explicit-any
export async function resolveSummaryTarget(
  admin: any,
  opts: {
    tenantId: string;
    clientId: string | null;
    leadId: string | null;
    campaignerIds: Array<string>;
    agencyId: string | null;
    summaryScope: RecordingRow["summary_scope"];
  },
): Promise<SummaryTarget | null> {
  const { tenantId, clientId, leadId, campaignerIds, agencyId, summaryScope } =
    opts;

  if (clientId) {
    const { data: client } = await admin
      .from("clients")
      .select("name")
      .eq("tenant_id", tenantId)
      .eq("id", clientId)
      .maybeSingle();
    return {
      targetType: "client",
      targetId: clientId,
      targetName: client?.name || "client",
    };
  }
  if (leadId && summaryScope === "lead") {
    const { data: lead } = await admin
      .from("leads")
      .select("company_name")
      .eq("tenant_id", tenantId)
      .eq("id", leadId)
      .maybeSingle();
    return {
      targetType: "lead",
      targetId: leadId,
      targetName: lead?.company_name || "lead",
    };
  }
  if (campaignerIds.length > 0) {
    const { data: team } = await admin
      .from("campaigners")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .in("id", campaignerIds);
    return {
      targetType: "campaigner",
      targetId: campaignerIds[0],
      targetName:
        (team || [])
          .map((member: { full_name: string }) => member.full_name)
          .join(", ") || "פגישה פנימית",
    };
  }
  if (!agencyId) {
    console.error(
      "[recording-pipeline] no agency available for general summary",
    );
    return null;
  }
  const { data: agency } = await admin
    .from("agencies")
    .select("name")
    .eq("tenant_id", tenantId)
    .eq("id", agencyId)
    .maybeSingle();
  return {
    targetType: "agency",
    targetId: agencyId,
    targetName: agency?.name || "סוכנות",
  };
}
