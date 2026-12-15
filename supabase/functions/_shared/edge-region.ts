/**
 * An Edge Function runs in the region nearest its caller unless the request names one
 * (https://supabase.com/docs/guides/functions/regional-invocation). The WhatsApp gateways call
 * from US East, so Carmen's turns ran in us-east-1 and paid a transatlantic round trip on every
 * query to the Frankfurt database. Naming the database's region keeps the agent beside its data.
 * Staging is a branch of Production and shares its region; EDGE_DB_REGION overrides it.
 */
export function dbRegion(): string {
  return Deno.env.get("EDGE_DB_REGION") || "eu-central-1";
}

/** Headers for a service-key JSON call to another function, run in the database's region. */
export function serviceCallHeaders(
  serviceKey: string | undefined,
): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${serviceKey}`,
    "x-region": dbRegion(),
  };
}
