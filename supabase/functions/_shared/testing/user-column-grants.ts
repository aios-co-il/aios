/**
 * Postgres' column grant on tenant_integrations, for a fake fetch: a signed-in
 * user's client may not read api_key (migration 20261217235000), so its read
 * of api_key or of every column answers 42501. The service role reads all.
 */

/** `serve`, refusing the reads the grant refuses. */
export function withUserColumnGrants(serve: typeof fetch): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    if (readsKeyAsUser(request)) {
      return Response.json(
        {
          code: "42501",
          message: "permission denied for table tenant_integrations",
        },
        { status: 403 },
      );
    }
    return await serve(request);
  };
}

/** Whether a user's client reads api_key from tenant_integrations. */
function readsKeyAsUser(request: Request): boolean {
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.pathname !== "/rest/v1/tenant_integrations"
  ) {
    return false;
  }
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (request.headers.get("authorization") === `Bearer ${serviceKey}`) {
    return false;
  }
  const columns = (url.searchParams.get("select") ?? "*").split(",");
  return columns.includes("*") || columns.includes("api_key");
}
