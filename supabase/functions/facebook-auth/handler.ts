import { getAuthUrl } from "./auth-url.ts";
import {
  corsHeaders,
  type FbDb,
  functionContext,
  jsonResponse,
} from "./context.ts";
import { legacyCallback } from "./legacy-callback.ts";
import { oauthCallback } from "./oauth/callback.ts";
import { getLeadForms } from "./pages/lead-forms.ts";
import { getPages } from "./pages/get-pages.ts";
import { subscribePage } from "./pages/subscribe.ts";

/** What every action gets: the request, its pre-read body and the service-role client. */
export type ActionContext = {
  req: Request;
  url: URL;
  bodyData: Record<string, unknown> | null;
  supabase: FbDb;
  supabaseUrl: string;
};

const ACTIONS: Record<string, (ctx: ActionContext) => Promise<Response>> = {
  get_auth_url: getAuthUrl,
  oauth_callback: oauthCallback,
  callback: legacyCallback,
  get_pages: getPages,
  get_lead_forms: getLeadForms,
  subscribe_page: subscribePage,
};

/** Routes one request by its `action` (query string first, then a POST body). */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  const { supabase, supabaseUrl } = functionContext();

  try {
    const url = new URL(req.url);
    const { action, bodyData } = await readAction(req, url);
    if (action && Object.hasOwn(ACTIONS, action)) {
      return await ACTIONS[action]({
        req,
        url,
        bodyData,
        supabase,
        supabaseUrl,
      });
    }
    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (error: unknown) {
    console.error("Error in facebook-auth:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({ error: message }, 500);
  }
}

/** The action, and for a POST without one in the URL the parsed body (read from a clone). */
async function readAction(
  req: Request,
  url: URL,
): Promise<{
  action: string | null;
  bodyData: Record<string, unknown> | null;
}> {
  const action = url.searchParams.get("action");
  if (req.method !== "POST" || action) {
    return { action, bodyData: null };
  }
  try {
    const bodyData = await req.clone().json();
    const bodyAction = bodyData?.action;
    return { action: bodyAction ? bodyAction : action, bodyData };
  } catch {
    // Body parsing failed, continue with URL action
    return { action, bodyData: null };
  }
}
