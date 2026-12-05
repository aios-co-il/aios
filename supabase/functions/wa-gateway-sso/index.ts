/**
 * wa-gateway-sso: a signed-in person opens the WhatsApp gateway module without
 * signing in again. See handler.ts.
 */
import { requireAuth } from "../_shared/security.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleSso, type SsoDeps } from "./handler.ts";

Deno.serve((req) => handleSso(req, liveDeps()));

/** The caller check, and the account read and token minting over the service key. */
function liveDeps(): SsoDeps {
  const db = serviceClient();
  return {
    caller: requireAuth,
    gatewayUrl: Deno.env.get("WA_GATEWAY_URL") ?? "",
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
