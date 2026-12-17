/**
 * wa-gateway-sso: a signed-in person opens the WhatsApp gateway module without
 * signing in again. See handler.ts.
 */
import { requireAuth } from "../_shared/security.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleSso, type SsoDeps } from "./handler.ts";
import {
  readRequestedTenantId,
  resolveSsoTenantId,
  stampTenantOnAuthUser,
} from "./tenant.ts";

Deno.serve(async (req) => handleSso(req, await liveDeps(req)));

/** The caller check, and the account read and token minting over the service key. */
async function liveDeps(req: Request): Promise<SsoDeps> {
  const db = serviceClient();
  const requestedTenantId = await readRequestedTenantId(req);
  return {
    caller: requireAuth,
    gatewayUrl: Deno.env.get("WA_GATEWAY_URL") ?? "",
    requestedTenantId,
    resolveTenantId: (userId, requested) =>
      resolveSsoTenantId(db, userId, requested),
    stampTenantId: (userId, tenantId) =>
      stampTenantOnAuthUser(db, userId, tenantId),
    async emailOf(userId) {
      const { data, error } = await db.auth.admin.getUserById(userId);
      if (error) {
        console.error("[wa-gateway-sso] user read failed", error.message);
        return null;
      }
      return data.user?.email ?? null;
    },
    async mintToken(email) {
      const { data, error } = await db.auth.admin.generateLink({
        type: "magiclink",
        email,
      });
      if (error) {
        console.error("[wa-gateway-sso] token mint failed", error.message);
        return null;
      }
      return data.properties?.hashed_token ?? null;
    },
  };
}
