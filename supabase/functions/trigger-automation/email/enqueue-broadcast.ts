/** Queue a draft broadcast through broadcast-enqueue as the service role. */
export async function enqueueBroadcastAsService(
  broadcastId: string,
): Promise<{ total: number }> {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(`${url}/functions/v1/broadcast-enqueue`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      apikey: key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ broadcastId }),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`broadcast-enqueue failed: ${result?.error || res.status}`);
  }
  return { total: Number(result?.total || 0) };
}
