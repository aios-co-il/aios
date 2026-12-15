// complete, list_assets and connect_manual: resolve the token, find the
// accounts, save the token for the org, then list or connect the numbers.
import type { MetaWhatsAppSessionInfo } from "../../_shared/meta-whatsapp.ts";
import { inspectToken } from "../graph/token-debug.ts";
import { reply } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";
import { connectNumbers } from "./connect-numbers.ts";
import { findWabas, noWabaReply } from "./find-wabas.ts";
import { listAssets } from "./list-assets.ts";
import { extendToken } from "./oauth-token.ts";
import { resolveToken } from "./resolve-token.ts";

/** Runs one connect action. */
export async function handleConnect(call: AuthCall): Promise<Response> {
  const { app, action } = call;
  if (!app.appId || !app.appSecret) {
    return reply({ error: "meta_whatsapp_not_configured" }, 503);
  }
  const suppliedToken = textField(call.body, "access_token").trim();
  const pin = textField(call.body, "pin").replace(/\D/g, "");

  const resolved = await resolveToken(call, suppliedToken);
  if (resolved instanceof Response) {
    return resolved;
  }
  let token = resolved;
  if (!token) {
    return reply({ error: "Failed to obtain a Meta access token" }, 400);
  }

  const sessionInfo = (call.body.session_info ?? {}) as MetaWhatsAppSessionInfo;
  const debug = await inspectToken(token, app.appToken, app.graphVersion);
  // A short-lived user token from the manual path is worth extending; system
  // user tokens are already long-lived and must never be exchanged.
  if (action === "connect_manual" && debug.type === "USER") {
    token = (await extendToken(app, token)) ?? token;
  }

  const { wabaIds, steps } = await findWabas(call, token, debug, sessionInfo);
  if (!wabaIds.length) {
    return noWabaReply(debug, steps);
  }

  // A validated token is an organization-level discovery credential. Saving it
  // once lets the same system user expose newly assigned WABAs and numbers
  // later without asking the operator to paste or generate another token.
  if (suppliedToken || action === "complete") {
    await saveCredential(call, token, debug.type);
  }
  if (action === "list_assets") {
    return await listAssets(call, token, debug, wabaIds, !suppliedToken);
  }
  return await connectNumbers(call, { token, pin, wabaIds, sessionInfo });
}

/** Saves the org's token for later discovery. */
async function saveCredential(call: AuthCall, token: string, type: string) {
  const { error } = await call.admin
    .from("meta_whatsapp_tenant_credentials")
    .upsert(
      {
        tenant_id: call.tenantId,
        access_token: token,
        token_type: type || null,
        api_token_last_4: token.slice(-4),
        updated_by: call.user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id" },
    );
  if (error) {
    throw error;
  }
}
