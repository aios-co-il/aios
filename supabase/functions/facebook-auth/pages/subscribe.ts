import {
  type FbDb,
  type FbIntegration,
  GRAPH,
  jsonResponse,
} from "../context.ts";
import type { ActionContext } from "../handler.ts";
import { loadIntegration } from "./integration.ts";

/** Subscribes the Page to the leadgen webhook and records it as the connection's Page. */
export async function subscribePage({
  req,
  bodyData,
  supabase,
  userId,
}: ActionContext): Promise<Response> {
  const data = bodyData || (await req.json());
  const { integration_id, page_id } = data;
  const integration = await loadIntegration(supabase, integration_id, userId);
  if (integration instanceof Response) {
    return integration;
  }

  const pagesSource = await pagesSourceOf(supabase, integration);
  const pages = pagesSource.settings?.pages || [];
  const page = pages.find((p) => p.id === page_id);
  const pageAccessToken = page?.access_token;
  if (!pageAccessToken) {
    console.error(
      "Page access token not found. Page ID:",
      page_id,
      "Available pages:",
      pages.map((p) => p.id),
    );
    return jsonResponse({ error: "Page access token not found" }, 400);
  }

  const subscribeResponse = await fetch(
    `${GRAPH}/${page_id}/subscribed_apps?subscribed_fields=leadgen&access_token=${pageAccessToken}`,
    { method: "POST" },
  );
  const subscribeData = await subscribeResponse.json();
  if (!subscribeResponse.ok) {
    return jsonResponse(
      { error: "Failed to subscribe page", details: subscribeData },
      400,
    );
  }

  // The current connection's settings, not the source's: a mirror keeps its own page choice.
  await supabase
    .from("tenant_integrations")
    .update({
      settings: {
        ...(integration.settings || {}),
        page_id,
        page_name: page?.name,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", integration_id);
  return jsonResponse({ success: true });
}

/** A shared (mirror) connection reads its Pages from the connection it mirrors. */
async function pagesSourceOf(
  supabase: FbDb,
  integration: FbIntegration,
): Promise<FbIntegration> {
  if (!integration.shared_from_integration_id) {
    return integration;
  }
  const { data: sourceIntegration } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("id", integration.shared_from_integration_id)
    .single();
  return sourceIntegration || integration;
}
