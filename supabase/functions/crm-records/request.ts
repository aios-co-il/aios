import { crmFailureResponse } from "../_shared/crm/http-error.ts";
import type { RecordBody, RecordCall } from "./call.ts";
import type { Clients } from "./clients.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { readRecords } from "./read-records.ts";
import { createRecord, deleteRecord, updateRecord } from "./write-records.ts";

/** The handler for each method crm-records serves. */
const METHODS: Record<string, (call: RecordCall) => Promise<Response>> = {
  GET: readRecords,
  POST: createRecord,
  PATCH: updateRecord,
  DELETE: deleteRecord,
};

/**
 * The crm-records request handler: authenticates the caller, resolves their
 * tenant, then routes by method with the service client, which reads past RLS
 * row limits. Unexpected exceptions are logged and answer a generic 500.
 */
export function createHandler(clients: Clients) {
  return async function handle(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    try {
      return await route(req, clients);
    } catch (error) {
      console.error("Error in crm-records function:", error);
      return crmFailureResponse(corsHeaders);
    }
  };
}

/** Authenticates the request and runs its method's handler. */
async function route(req: Request, clients: Clients): Promise<Response> {
  const auth = clients.userClient(req);
  const {
    data: { user },
    error: authError,
  } = await auth.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const { data: tenantId, error: tenantError } = await auth.rpc(
    "get_user_tenant_id",
    { _user_id: user.id },
  );
  if (tenantError || !tenantId) {
    console.error("Tenant lookup error:", tenantError, "user_id:", user.id);
    return jsonResponse(
      {
        error: "No tenant found",
        details: tenantError?.message || "User not associated with any tenant",
      },
      403,
    );
  }

  const db = clients.adminClient();
  if (!db) {
    return jsonResponse(
      { error: "Server misconfiguration: missing service role key" },
      500,
    );
  }

  const body = await readBody(req);
  const handler = METHODS[req.method];
  if (!handler) {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }
  return handler({ req, userId: user.id, tenantId, db, body });
}

/** The JSON body, or {} when it is empty or not JSON (GET sends none). */
async function readBody(req: Request): Promise<RecordBody> {
  try {
    const text = await req.text();
    return text ? (JSON.parse(text) as RecordBody) : {};
  } catch {
    return {};
  }
}
