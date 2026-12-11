import { type ShareDb, jsonResponse } from "./http.ts";

/** The closures and revenue a share viewer enters. */
type ManualRoi = { closures?: number | null; revenue?: number | null };

/**
 * POST: a viewer of an active share link saves manual_roi (closures and
 * revenue) on the shared table. The share token is the only credential.
 */
export async function saveManualRoi(
  req: Request,
  createDb: () => ShareDb,
): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const shareToken = body?.token as string | undefined;
    const manualRoi = body?.manual_roi as ManualRoi | undefined;
    if (!shareToken || !manualRoi) {
      return jsonResponse({ error: "Missing token or manual_roi" }, 400);
    }

    const supabase = createDb();

    const { data: share } = await supabase
      .from("table_shares")
      .select("table_id, is_active")
      .eq("share_token", shareToken)
      .eq("is_active", true)
      .single();

    if (!share?.table_id) {
      return jsonResponse({ error: "Invalid or inactive share link" }, 404);
    }

    const { data: tbl } = await supabase
      .from("crm_tables")
      .select("integration_settings")
      .eq("id", share.table_id)
      .single();

    const baseSettings = tbl?.integration_settings || {};
    const newSettings = {
      ...baseSettings,
      manual_roi: {
        closures:
          manualRoi.closures == null ? null : Number(manualRoi.closures) || 0,
        revenue:
          manualRoi.revenue == null ? null : Number(manualRoi.revenue) || 0,
      },
    };

    const { error: updateError } = await supabase
      .from("crm_tables")
      .update({ integration_settings: newSettings })
      .eq("id", share.table_id);

    if (updateError) {
      return jsonResponse({ error: updateError.message }, 500);
    }

    return jsonResponse({ success: true });
  } catch (err) {
    console.error("Error in public-table POST:", err);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
