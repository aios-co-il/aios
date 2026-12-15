import { type AssetView } from "../assets.ts";
import { type Db } from "../db.ts";

/**
 * The site workshop_inspect_site reads: the address Carmen passed, else the project's site asset
 * or saved website, else the client's website. Empty when there is none.
 */
export async function siteAddress(
  supabase: Db,
  tenantId: string,
  project: { client_id?: string | null; payload: Record<string, unknown> },
  assets: Array<AssetView>,
  args: Record<string, unknown>,
): Promise<string> {
  let wanted = String(args.url ?? "").trim();
  if (!wanted) {
    wanted =
      assets.find((a) => a.asset_type === "site" && a.url)?.url ??
      (typeof project.payload.client_website === "string"
        ? project.payload.client_website
        : "");
  }
  if (!wanted && project.client_id) {
    const client = await supabase
      .from("clients")
      .select("website")
      .eq("id", project.client_id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    wanted = String(client.data?.website ?? "").trim();
  }
  return wanted;
}
