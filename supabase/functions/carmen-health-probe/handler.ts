import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { recallApiKey } from "../_shared/recall.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CheckRow } from "./check-row.ts";
import { corsHeaders, probeEarlyResponse } from "./caller.ts";
import { RETENTION_DAYS } from "./config.ts";
import { deliverDigests } from "./deliveries.ts";
import { alertWhenAllProvidersDown } from "./probes/all-providers-down.ts";
import { probeCursorMcpAuth } from "./probes/cursor-mcp-auth.ts";
import { probeDatabase } from "./probes/database.ts";
import { checkElevenLabsCredit } from "./probes/elevenlabs-credit.ts";
import { alertOnFailedTasks } from "./probes/failed-tasks.ts";
import { probeMcpFunctions } from "./probes/mcp-functions.ts";
import { probeOpenAI } from "./probes/openai.ts";
import { resolveOpenAIKey } from "./probes/openai-key.ts";
import { probeProviderCanaries } from "./probes/provider-canaries.ts";
import { probeRecall } from "./probes/recall.ts";
import { probeWhatsAppLines } from "./probes/whatsapp-lines.ts";

/** Runs every probe in order, stores the rows, sends due digests and prunes old checks. */
export async function handleProbe(req: Request): Promise<Response> {
  const early = probeEarlyResponse(req);
  if (early) {
    return early;
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabase = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const rows: Array<CheckRow> = [];

  await probeDatabase(supabase, rows);
  await probeMcpFunctions(supabaseUrl, rows);
  await probeCursorMcpAuth(supabase, rows);
  const openaiKey = await resolveOpenAIKey(supabase);
  if (openaiKey) {
    await probeOpenAI(supabase, rows, openaiKey);
  }
  await probeProviderCanaries(supabase, rows);
  await alertWhenAllProvidersDown(serviceClient(), rows);
  if (recallApiKey()) {
    await probeRecall(supabase, rows);
  }
  await probeWhatsAppLines(supabase, rows);
  await checkElevenLabsCredit(supabase);
  await alertOnFailedTasks(supabase);

  const { error: insertError } = await supabase
    .from("service_health_checks")
    .insert(rows);

  const deliveries = await deliverDigests(supabase, rows);

  // Retention: this table only, precise WHERE on checked_at
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400000).toISOString();
  await supabase
    .from("service_health_checks")
    .delete()
    .lt("checked_at", cutoff);

  return new Response(
    JSON.stringify({
      success: !insertError,
      checks: rows.length,
      deliveries,
      error: insertError?.message,
    }),
    {
      status: insertError ? 500 : 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}
