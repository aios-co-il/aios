// The token AIOS will act with. Embedded Signup hands back an authorization
// code; the manual path hands back a system user token; list_assets falls
// back to the token the org saved.
import { reply } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";
import { exchangeCode, extendToken } from "./oauth-token.ts";

const CODE_REFUSED_HINT =
  " Meta דחתה את הקוד. בדקו ש-aios.co.il מופיע ב-Allowed Domains for the JavaScript SDK וב-Valid OAuth Redirect URIs, ושה-Configuration הוא זרימת WhatsApp Embedded Signup. לחלופין חברו את המספר במסלול הידני עם Access Token.";

/** The business token ("" when none), or the refusal to send. */
export async function resolveToken(
  call: AuthCall,
  suppliedToken: string,
): Promise<string | Response> {
  if (call.action === "complete") {
    return await signupToken(call, suppliedToken);
  }
  if (suppliedToken) {
    return suppliedToken;
  }
  const { data: storedCredential, error: storedCredentialError } =
    await call.admin
      .from("meta_whatsapp_tenant_credentials")
      .select("access_token")
      .eq("tenant_id", call.tenantId)
      .maybeSingle();
  if (storedCredentialError) {
    throw storedCredentialError;
  }
  if (!storedCredential?.access_token) {
    return reply({ error: "access_token_required" }, 400);
  }
  return String(storedCredential.access_token);
}

/** Embedded Signup: exchange the code, else extend the token it supplied. */
async function signupToken(
  call: AuthCall,
  suppliedToken: string,
): Promise<string | Response> {
  const rawCode = textField(call.body, "code").trim();
  // The JS SDK cross-domain bridge sometimes hands back a "cb=" arbiter id.
  // That is never a usable authorization code.
  const code = rawCode.startsWith("cb=") ? "" : rawCode;
  if (!code && !suppliedToken) {
    return reply({ error: "exchange_code_required" }, 400);
  }

  if (code) {
    const exchanged = await exchangeCode(call.app, code, call.body);
    if ("token" in exchanged) {
      return exchanged.token;
    }
    if (!suppliedToken) {
      const lastError = exchanged.lastError;
      const hint = lastError?.error_subcode === 36008 ? CODE_REFUSED_HINT : "";
      return reply(
        {
          error: `${lastError?.message || "Failed to exchange Meta authorization code"}${hint}`,
          code: "code_exchange_failed",
          meta_error: lastError ?? null,
        },
        400,
      );
    }
  }
  return (await extendToken(call.app, suppliedToken)) ?? suppliedToken;
}
