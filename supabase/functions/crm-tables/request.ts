import type { Clients } from "./clients.ts";
import { createTable } from "./create-table.ts";
import { deleteTable } from "./delete-table.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { listTables } from "./list-tables.ts";
import { updateTable } from "./update-table.ts";

/**
 * The crm-tables handler: the signed-in user lists, creates, updates and
 * deletes report tables. Writes RLS refuses fall back to the service role
 * only inside the caller's campaigner or SEO scope.
 */
export function createHandler(
  clients: Clients,
): (req: Request) => Promise<Response> {
  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    try {
      const supabase = clients.userClient(req);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      const call = { req, supabase, userId: user.id, clients };
      switch (req.method) {
        case "GET":
          return await listTables(call);
        case "POST":
          return await createTable(call);
        case "PATCH":
          return await updateTable(call);
        case "DELETE":
          return await deleteTable(call);
        default:
          return jsonResponse({ error: "Method not allowed" }, 405);
      }
    } catch (error) {
      console.error("Error in crm-tables function:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return jsonResponse({ error: errorMessage }, 500);
    }
  };
}
