import { crmFailureResponse } from "../_shared/crm/http-error.ts";
import type { FieldCall } from "./call.ts";
import { deleteField, updateField } from "./change-field.ts";
import type { Db } from "./clients.ts";
import { createField } from "./create-field.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { readFields } from "./read-fields.ts";

/** The handler for each method crm-fields serves. */
const METHODS: Record<string, (call: FieldCall) => Promise<Response>> = {
  GET: readFields,
  POST: createField,
  PATCH: updateField,
  DELETE: deleteField,
};

/**
 * The crm-fields request handler: every read and write goes through the
 * caller's own client, so RLS scopes it. A thrown error answers 500 with its
 * message and the error itself as details.
 */
export function createHandler(clientFor: (req: Request) => Db) {
  return async function handle(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    try {
      return await route(req, clientFor(req));
    } catch (error) {
      console.error("Error in crm-fields function:", error);
      return crmFailureResponse(corsHeaders);
    }
  };
}

/** Checks the session and runs the method's handler. */
async function route(req: Request, db: Db): Promise<Response> {
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  const handler = METHODS[req.method];
  if (!handler) {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  return handler({ req, url: new URL(req.url), db });
}
