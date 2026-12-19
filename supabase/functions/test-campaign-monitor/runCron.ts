export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";

export const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

/** Invoke an integration sync until it reports that processing is complete. */
export async function runCron(fnName: string, maxBatches = 20) {
  const summary: { invocations: number; last_response: unknown } = {
    invocations: 0,
    last_response: null,
  };
  for (let i = 0; i < maxBatches; i++) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SERVICE_KEY}`,
      },
      body: JSON.stringify({}),
    });
    const json = await res.json().catch(() => ({}));
    summary.invocations++;
    summary.last_response = json;
    if (!json?.has_more) {
      break;
    }
    // small delay between batches to let chained self-invokes settle
    await new Promise((r) => setTimeout(r, 1500));
  }
  return summary;
}
