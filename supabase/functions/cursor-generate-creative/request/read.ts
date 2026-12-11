import { json } from "../http.ts";

/** A parsed call: the raw body plus the three fields every action reads. */
export interface CreativeRequest {
  req: Request;
  body: Record<string, unknown>;
  action: string;
  tenantId: string;
  itemId: string;
}

const ACTIONS_WITHOUT_ITEM = new Set([
  "status",
  "ensure",
  "learn",
  "replace_variation",
]);

/** Parse the JSON body and check tenant_id / item_id; returns the error response when invalid. */
export async function readRequest(
  req: Request,
): Promise<CreativeRequest | Response> {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const action = String(body.action ?? "dispatch");
  const tenantId = String(body.tenant_id ?? "");
  const itemId = String(body.item_id ?? "");
  if (!tenantId) {
    return json({ error: "tenant_id is required" }, 400);
  }
  if (!ACTIONS_WITHOUT_ITEM.has(action) && !itemId) {
    return json({ error: "tenant_id and item_id are required" }, 400);
  }
  return { req, body, action, tenantId, itemId };
}
