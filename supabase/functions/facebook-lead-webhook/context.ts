import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.75.0";

/**
 * The service-role client, untyped: field mappings write any leads column
 * the form names, which the generated Insert type cannot express.
 */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no generated Database type for these tables
export type WebhookDb = SupabaseClient<any>;

/** What every step of one webhook call shares. */
export type WebhookContext = {
  supabase: WebhookDb;
  supabaseUrl: string;
  serviceKey: string;
};

/** The context from the function's environment. */
export function webhookContext(): WebhookContext {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return {
    supabase: createClient(supabaseUrl, serviceKey),
    supabaseUrl,
    serviceKey,
  };
}

/** Posts one trigger-automation request as the service role. */
export async function postTrigger(
  ctx: WebhookContext,
  payload: unknown,
): Promise<Response> {
  return await fetch(`${ctx.supabaseUrl}/functions/v1/trigger-automation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ctx.serviceKey}`,
    },
    body: JSON.stringify(payload),
  });
}
