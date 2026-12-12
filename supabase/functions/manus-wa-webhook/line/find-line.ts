import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { JsonRecord } from "../payload/pick-obj.ts";
import { ok } from "../payload/respond.ts";

/** The manus_wa line a webhook names, as the handler reads it. */
export type LineRow = {
  id: string;
  tenant_id: string;
  user_id: string | null;
  settings: Json;
  api_key: string | null;
};

/** Where an event names its line and secret: headers, query, or the body. */
export type LineCall = {
  req: Request;
  outer: JsonRecord;
  inner: JsonRecord;
};

/** The secret the call carries, from the first place Manus put one. */
export function secretOf({ req, outer, inner }: LineCall): string {
  const url = new URL(req.url);

  // Collect every possible secret source Manus may use
  const headerSecret =
    req.headers.get("x-wa-gateway-secret") ||
    req.headers.get("x-webhook-secret") ||
    req.headers.get("x-manus-secret") ||
    req.headers.get("x-webhook-signature") ||
    url.searchParams.get("secret") ||
    (outer?.secret as string | undefined) ||
    (inner?.secret as string | undefined) ||
    "";
  return headerSecret;
}

/** A line found by the instance id its call names. */
export type FoundLine = { integ: LineRow; instanceId: Json };

/** The active line of the call's instance, or the error answer to send. */
export async function findLine(
  supabase: DbClient,
  { req, outer, inner }: LineCall,
): Promise<FoundLine | Response> {
  const url = new URL(req.url);

  const headerInstanceId = req.headers.get("x-wa-gateway-instance") || "";
  const instanceId =
    outer.instanceId ||
    inner.instanceId ||
    outer.instance_id ||
    inner.instance_id ||
    headerInstanceId ||
    url.searchParams.get("instanceId") ||
    "";

  if (!instanceId) {
    console.error(
      "Missing instanceId. Headers:",
      JSON.stringify(Object.fromEntries(req.headers)),
    );
    return ok({ error: "Missing instanceId" }, 400);
  }

  // Find integration by instance ID
  const { data: integrations } = await supabase
    .from("tenant_integrations")
    .select("id, tenant_id, user_id, settings, api_key")
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .filter("settings->>instance_id", "eq", String(instanceId))
    .order("created_at", { ascending: false })
    .limit(1);

  const integ = integrations?.[0];
  if (!integ) {
    console.error("No active manus_wa integration for instance", instanceId);
    return ok({ error: "No active integration" }, 404);
  }
  return { integ, instanceId };
}
