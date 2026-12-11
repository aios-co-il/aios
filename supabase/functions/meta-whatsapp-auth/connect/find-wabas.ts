// Which WhatsApp accounts to connect: the one asked for, the ones Embedded
// Signup reported, the ones the token was granted, then discovery.
import type { MetaWhatsAppSessionInfo } from "../../_shared/meta-whatsapp.ts";
import { discoverWabas, type DiscoveryStep } from "../graph/discover-wabas.ts";
import type { TokenDebug } from "../graph/token-debug.ts";
import { reply, unique } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";

export type FoundWabas = {
  wabaIds: Array<string>;
  steps: Array<DiscoveryStep>;
};

/** The accounts to work on, with the discovery steps tried. */
export async function findWabas(
  call: AuthCall,
  token: string,
  debug: TokenDebug,
  sessionInfo: MetaWhatsAppSessionInfo,
): Promise<FoundWabas> {
  const requestedWabaId = textField(call.body, "waba_id").trim();
  const businessId = textField(call.body, "business_id").trim();
  let wabaIds = unique([
    ...(requestedWabaId ? [requestedWabaId] : []),
    ...(Array.isArray(sessionInfo.waba_ids) ? sessionInfo.waba_ids : []),
    ...(sessionInfo.waba_id ? [sessionInfo.waba_id] : []),
  ]);
  if (!wabaIds.length) {
    wabaIds = debug.wabaIds;
  }

  // Manual token management is intentionally broader than Embedded Signup:
  // every refresh should look for newly assigned accounts, while retaining
  // WABAs already known to AIOS if Meta's discovery edge is temporarily
  // unavailable. `business_management` is required by Meta for portfolio-wide
  // discovery, but existing WABAs remain usable with the WhatsApp scopes alone.
  if (!requestedWabaId && call.action !== "complete") {
    const knownWabaIds = await knownWabas(call);
    const discovered = await discoverWabas(
      token,
      call.app.graphVersion,
      businessId,
    );
    return {
      wabaIds: unique([...wabaIds, ...knownWabaIds, ...discovered.wabaIds]),
      steps: discovered.steps,
    };
  }
  if (!wabaIds.length) {
    return await discoverWabas(token, call.app.graphVersion, businessId);
  }
  return { wabaIds, steps: [] };
}

/** The WABAs of the org's existing Meta lines. */
async function knownWabas(call: AuthCall): Promise<Array<string>> {
  const { data: knownIntegrations, error } = await call.admin
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", call.tenantId)
    .eq("integration_type", "meta_whatsapp");
  if (error) {
    throw error;
  }
  return (knownIntegrations ?? [])
    .map((integration) => {
      const settings = integration?.settings;
      return settings &&
        typeof settings === "object" &&
        !Array.isArray(settings)
        ? settings.waba_id
        : undefined;
    })
    .filter(
      (value): value is string => typeof value === "string" && Boolean(value),
    );
}

/** No account found: why, with the scopes and the discovery steps. */
export function noWabaReply(
  debug: TokenDebug,
  steps: Array<DiscoveryStep>,
): Response {
  const hasWhatsAppScopes = debug.scopes.some((scope) =>
    scope.startsWith("whatsapp_business"),
  );
  // Meta grants system users unscoped permissions, so the right scopes with
  // no discoverable account means the account was never assigned to the user.
  const guidance = hasWhatsAppScopes
    ? "האסימון כולל את הרשאות ה-WhatsApp, אך Meta לא חשפה דרכו אף חשבון. הקצו את חשבון ה-WhatsApp ל-System User (Add assets → WhatsApp accounts → Full control), או הזינו כאן את ה-WhatsApp Business Account ID ידנית."
    : "ודאו שהאסימון כולל whatsapp_business_management ו-whatsapp_business_messaging ושהוקצה לו חשבון WhatsApp.";
  const scopeNote = debug.scopes.length
    ? ` ההרשאות שהתקבלו: ${debug.scopes.join(", ")}.`
    : "";
  return reply(
    {
      error: `Meta לא החזירה חשבון WhatsApp Business. ${guidance}${scopeNote}`,
      code: "waba_not_granted",
      granted_scopes: debug.scopes,
      token_type: debug.type,
      discovery: steps,
    },
    400,
  );
}
