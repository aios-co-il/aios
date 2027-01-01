import type { ClientAccessOutcome } from "../_shared/client-access/outcome.ts";
import type { ClientAccessAsk } from "../_shared/client-access/request.ts";
import { corsHeaders } from "../_shared/cors.ts";
import type { requireAuth } from "../_shared/security.ts";
import { type DecideBody, parseBody } from "./body.ts";

export type ClientAccessDeps = {
  /** Who the request proved to be; only a signed-in person may ask or decide. */
  caller: typeof requireAuth;
  request: (ask: ClientAccessAsk) => Promise<ClientAccessOutcome>;
  /** The decision, made as the caller: false when it was already decided. */
  decide: (
    authorization: string,
    body: DecideBody,
  ) => PromiseLike<{
    data: boolean | null;
    error: { code?: string; message: string } | null;
  }>;
  notifyRequester: (requestId: string, approved: boolean) => Promise<void>;
};

/** Postgres insufficient_privilege, raised for a caller who may not decide. */
const FORBIDDEN = "42501";

/** The response to one request. */
export async function handleClientAccess(
  req: Request,
  deps: ClientAccessDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }
  const caller = await deps.caller(req);
  if (caller?.kind !== "user" || !caller.userId) {
    return reply({ error: "unauthorized" }, 401);
  }
  const body = parseBody(await req.json().catch(() => null));
  if (!body) {
    return reply({ error: "invalid_request" }, 400);
  }

  try {
    if (body.action === "request") {
      const { tenant_id: tenantId, name, phone, email } = body;
      const outcome = await deps.request({
        tenantId,
        userId: caller.userId,
        client: { name, phone, email },
      });
      return reply({ outcome });
    }
    return await decide(req.headers.get("Authorization") ?? "", body, deps);
  } catch (error) {
    console.error(`[client-access-request] ${body.action} failed`, error);
    return reply({ error: "failed" }, 500);
  }
}

/** Records the decision as the caller, then tells the requester. */
async function decide(
  authorization: string,
  body: DecideBody,
  deps: ClientAccessDeps,
): Promise<Response> {
  const { data: decided, error } = await deps.decide(authorization, body);
  if (error?.code === FORBIDDEN) {
    return reply({ error: "forbidden" }, 403);
  }
  if (error) {
    throw error;
  }
  if (decided) {
    await deps.notifyRequester(body.request_id, body.approve);
  }
  return reply({ decided });
}

/** A JSON response with CORS headers. */
function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
