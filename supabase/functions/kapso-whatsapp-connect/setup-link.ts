// The setup link a member opens to connect a number through Kapso, and the
// organization name its Kapso customer carries.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { appOrigin } from "../_shared/carmen/skin-gallery.ts";
import {
  type Caller,
  ConnectRefusal,
  type KapsoConnectDeps,
} from "./contract.ts";
import type { KapsoPlatform } from "./platform.ts";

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
  const tenantName = await organizationName(deps.admin, caller.tenantId);
  const customer = await platform.findOrCreateCustomer(
    caller.tenantId,
    tenantName,
  );

  return platform.createSetupLink(
    customer.id,
    `${origin}${returnPath}?kapso=connected`,
    `${origin}${returnPath}?kapso=failed`,
  );
}

/** The organization's name, as Kapso shows the customer. */
export async function organizationName(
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
