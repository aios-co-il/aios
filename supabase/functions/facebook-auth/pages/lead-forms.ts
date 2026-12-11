import { GRAPH, jsonResponse } from "../context.ts";
import type { ActionContext } from "../handler.ts";
import { loadIntegration } from "./integration.ts";

/** A Page's lead forms, read with the Page token when the connection has it. */
export async function getLeadForms({
  req,
  supabase,
  userId,
}: ActionContext): Promise<Response> {
  const { integration_id, page_id } = await req.json();
  const integration = await loadIntegration(supabase, integration_id, userId);
  if (integration instanceof Response) {
    return integration;
  }

  const pages = integration.settings?.pages || [];
  const page = pages.find((p) => p.id === page_id);
  const pageAccessToken = page?.access_token || integration.api_key;

  const formsResponse = await fetch(
    `${GRAPH}/${page_id}/leadgen_forms?access_token=${pageAccessToken}`,
  );
  const formsData = await formsResponse.json();
  if (!formsResponse.ok) {
    return jsonResponse(
      { error: "Failed to fetch forms", details: formsData },
      400,
    );
  }
  return jsonResponse({ forms: formsData.data || [] });
}
