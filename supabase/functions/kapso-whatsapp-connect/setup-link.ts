// The setup link a member opens to connect a number through Kapso, and the
// organization's Kapso customer it belongs to.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { appOrigin } from "../_shared/carmen/skin-gallery.ts";
import {
  type Caller,
  ConnectRefusal,
  type KapsoConnectDeps,
} from "./contract.ts";
import type { KapsoCustomer, KapsoPlatform } from "./platform.ts";

/** A setup link for the organization's Kapso customer, returning to `return_path` in the app. */
export async function startSetup(
  request: Request,
  body: Record<string, unknown>,
  caller: Caller,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<string> {
  const returnPath =
    typeof body.return_path === "string" ? body.return_path : "";
  // A path inside the app only: no scheme, host or protocol-relative URL.
  if (!/^\/(?!\/)[^\s?#\\]*$/.test(returnPath)) {
    throw new ConnectRefusal(400, "valid_return_path_required");
  }
  const origin = appOrigin(request.headers.get("Origin"), deps.appUrl);
  const customer = await tenantKapsoCustomer(
    deps.admin,
    platform,
    caller.tenantId,
  );

  // The tenant lets the app finish the setup only for the organization that
  // started it, even if another tab switched organizations meanwhile.
  const back = `${origin}${returnPath}?kapso_tenant=${caller.tenantId}&kapso=`;
  return platform.createSetupLink(
    customer.id,
    `${back}connected`,
    `${back}failed`,
  );
}

/** The organization's Kapso customer (keyed by its tenant id), created on first use. */
export async function tenantKapsoCustomer(
  admin: SupabaseClient,
  platform: KapsoPlatform,
  tenantId: string,
): Promise<KapsoCustomer> {
  const tenantName = await organizationName(admin, tenantId);
  return platform.findOrCreateCustomer(tenantId, tenantName);
}

/** The organization's name, as Kapso shows the customer. */
async function organizationName(
  admin: SupabaseClient,
  tenantId: string,
): Promise<string> {
  const { data, error } = await admin
    .from("tenants")
    .select("name")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return typeof data?.name === "string" && data.name ? data.name : tenantId;
}
