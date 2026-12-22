import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import { timingSafeEqual } from "../_shared/security.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  findWebhookLine,
  type WebhookLine,
} from "../_shared/green-api-webhook-auth/line.ts";

export type ConfigureRequest = {
  instanceId: string;
  apiToken: string;
  integrationId?: string;
};

/** Save flow: instanceId + apiToken. Refresh flow: integrationId only (server loads the token). */
export async function readConfigureRequest(
  req: Request,
): Promise<ConfigureRequest | null> {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return null;
  }

  const integrationId =
    "integrationId" in body && typeof body.integrationId === "string"
      ? body.integrationId
      : undefined;
  const instanceId = "instanceId" in body ? body.instanceId : null;
  const apiToken = "apiToken" in body ? body.apiToken : null;

  if (integrationId && (!apiToken || apiToken === "")) {
    return { instanceId: "", apiToken: "", integrationId };
  }

  if (typeof apiToken !== "string" || !apiToken) {
    return null;
  }
  if (typeof instanceId === "number") {
    return { instanceId: `${instanceId}`, apiToken, integrationId };
  }
  return typeof instanceId === "string" && instanceId
    ? { instanceId, apiToken, integrationId }
    : null;
}

/** Resolves the Green API line the caller may configure for this request. */
export async function callerLine(
  db: Pick<DbClient, "from" | "rpc">,
  body: ConfigureRequest,
  userId: string,
): Promise<WebhookLine | null | "lookup_failed"> {
  let line: WebhookLine | null;

  if (body.integrationId) {
    const { data, error } = await db
      .from("tenant_integrations")
      .select(
        "id, tenant_id, user_id, settings, instance_id, api_key, integration_type, is_active",
      )
      .eq("id", body.integrationId)
      .eq("integration_type", "green_api")
      .eq("is_active", true)
      .maybeSingle();
    if (error) {
      console.error("[configure-green-api] integration lookup failed", error);
      return "lookup_failed";
    }
    line = data as WebhookLine | null;
    if (!line?.api_key || line.user_id !== userId) {
      return null;
    }
  } else {
    const lookup = await findWebhookLine(db, body.instanceId);
    if (lookup.error) {
      console.error("[configure-green-api] line lookup failed", lookup.error);
      return "lookup_failed";
    }
    line = lookup.line;
    if (!line?.api_key || !timingSafeEqual(body.apiToken, line.api_key)) {
      console.warn("[configure-green-api] refused: no line with this token", {
        user_id: userId,
      });
      return null;
    }
  }

  try {
    const access = await tenantUserAccess(db, line.tenant_id, userId);
    if (access.member || access.superAdmin) {
      return line;
    }
  } catch (e) {
    console.error("[configure-green-api] access lookup failed", e);
    return "lookup_failed";
  }
  console.warn(
    "[configure-green-api] refused: not a member of the line's tenant",
    {
      user_id: userId,
      integration_id: line.id,
    },
  );
  return null;
}
