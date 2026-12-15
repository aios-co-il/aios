import { GRAPH, jsonResponse } from "../context.ts";
import type { ActionContext } from "../handler.ts";
import { loadIntegration } from "./integration.ts";

/** The Pages the connection's user token can see now. */
export async function getPages({
  req,
  supabase,
  userId,
}: ActionContext): Promise<Response> {
  const { integration_id } = await req.json();
  const integration = await loadIntegration(supabase, integration_id, userId);
  if (integration instanceof Response) {
    return integration;
  }

  const pagesResponse = await fetch(
    `${GRAPH}/me/accounts?access_token=${integration.api_key}`,
  );
  const pagesData = await pagesResponse.json();
  if (!pagesResponse.ok) {
    return jsonResponse(
      { error: "Failed to fetch pages", details: pagesData },
      400,
    );
  }
  return jsonResponse({ pages: pagesData.data || [] });
}
