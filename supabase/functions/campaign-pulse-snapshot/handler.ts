/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { loadPulseSettings } from "../_shared/pulse-settings.mjs";
import { bearerAuthorized } from "./request/auth.ts";
import { runDailyClientRetention } from "./retention.ts";
import { json } from "./responses.ts";
import { runFlagsOf } from "./run/flags.ts";
import { runTenantPulse } from "./run/tenant-pulse.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** One pulse run: the daily retention, or a snapshot (and delivery) per org. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok");
  }
  if (!bearerAuthorized(req.headers.get("authorization"))) {
    return json({ error: "Unauthorized" }, 401);
  }
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const body = await requestBody(req);
  if (body.retention_daily === true) {
    const retention = await runDailyClientRetention();
    return json(retention);
  }
  const flags = runFlagsOf(body);
  const {
    data: settings,
    error: settingsError,
    legacySchema,
  } = await loadPulseSettings(supabase, body.tenant_id);
  if (settingsError) {
    return json({ error: settingsError.message }, 500);
  }
  if (legacySchema) {
    console.warn(
      "[campaign-pulse] pulse_alert_rules missing; instant alerts disabled until schema deployment",
    );
  }

  const results: Array<any> = [];
  for (const setting of settings || []) {
    results.push(await runTenantPulse(supabase, setting, body, flags));
  }
  const success = results.every((result) => !result.error);
  return json(
    { success, results, schema_degraded: legacySchema },
    success ? 200 : 500,
  );
}

/** The JSON body, or {} for a cron's empty or unreadable one. */
async function requestBody(req: Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
