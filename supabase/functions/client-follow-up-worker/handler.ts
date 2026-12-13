// The worker's request handler: one client (body.client_id) or the cron
// sweep; held whole over Shabbat.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { shabbatHeldResponse } from "../_shared/shabbat/held-response.ts";
import type { ClientRow } from "./client-row.ts";
import { dueClients, fetchClient } from "./due-clients.ts";
import { processClient } from "./process-client.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Sends every due client follow-up; 207 when some clients failed. */
export async function handleClientFollowUps(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const results: Array<unknown> = [];
  const errors: Array<{ client_id: string; error: string }> = [];

  try {
    const body = await req.json().catch(() => ({}));
    // Follow-up markers stay NULL while held, so the run after Shabbat sends each once.
    const shabbatHold = shabbatHeldResponse(corsHeaders);
    if (shabbatHold) {
      return shabbatHold;
    }
    let clients: Array<ClientRow> = [];

    if (body?.client_id) {
      const client = await fetchClient(supabase, String(body.client_id));
      if (client) {
        clients = [client];
      }
    } else {
      clients = await dueClients(supabase);
    }

    for (const client of clients) {
      try {
        results.push(...(await processClient(supabase, client)));
      } catch (error) {
        errors.push({
          client_id: client.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    console.log("[client-follow-up-worker]", {
      clients: clients.length,
      results: results.length,
      errors,
    });
    return json(
      { ok: errors.length === 0, processed: clients.length, results, errors },
      errors.length ? 207 : 200,
    );
  } catch (error) {
    console.error("[client-follow-up-worker] fatal error", error);
    return json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      500,
    );
  }
}
