// duplicate-client: copies a client the caller can see into a new client,
// optionally with its contacts, team and credentials.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { callerClient } from "./caller.ts";
import { copyParts } from "./copy-parts.ts";
import { copyClientRow } from "./copy-row.ts";
import { corsHeaders, json } from "./http.ts";

/** What the screen sends. */
interface DuplicateOptions {
  clientId: string;
  newName: string;
  includeContacts?: boolean;
  includeTeam?: boolean;
  includeCredentials?: boolean;
}

/** Handles one request: preflight, then the copy. */
export async function handleDuplicateClient(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await duplicate(req);
  } catch (e: any) {
    console.error("duplicate-client error:", e);
    return json({ error: e?.message || "Unknown error" }, 500);
  }
}

/** Checks the caller and source, inserts the copy and copies the chosen parts. */
async function duplicate(req: Request): Promise<Response> {
  const userClient = await callerClient(req);
  if (userClient instanceof Response) {
    return userClient;
  }
  const body = (await req.json()) as DuplicateOptions;
  const { clientId, newName } = body;
  if (!clientId || !newName?.trim()) {
    return json({ error: "clientId and newName are required" }, 400);
  }

  // The service role writes across tables, so the caller's own RLS read of the
  // source decides whether they may copy it.
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: source, error: srcErr } = await userClient
    .from("clients")
    .select("*")
    .eq("id", clientId)
    .maybeSingle();
  if (srcErr || !source) {
    return json({ error: "Source client not found or access denied" }, 404);
  }

  const { data: inserted, error: insErr } = await admin
    .from("clients")
    .insert(copyClientRow(source, newName))
    .select("id, tenant_id")
    .single();
  if (insErr || !inserted) {
    console.error("Insert failed:", insErr);
    return json({ error: insErr?.message || "Insert failed" }, 500);
  }

  const stats = await copyParts(
    admin,
    {
      sourceId: clientId,
      newClientId: inserted.id,
      newTenantId: inserted.tenant_id,
    },
    {
      contacts: body.includeContacts,
      team: body.includeTeam,
      credentials: body.includeCredentials,
    },
  );
  return json({ success: true, newClientId: inserted.id, stats });
}
