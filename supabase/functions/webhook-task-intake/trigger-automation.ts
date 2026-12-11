/** POSTs one trigger to the trigger-automation edge function. */
export function postAutomationTrigger(
  triggerType: string,
  data: Record<string, unknown>,
  tenantId: string,
): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return fetch(`${supabaseUrl}/functions/v1/trigger-automation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${supabaseKey}`,
    },
    body: JSON.stringify({
      trigger_type: triggerType,
      data,
      tenant_id: tenantId,
    }),
  });
}
