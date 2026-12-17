// Points a Green API line's webhooks at green-api-webhook and gives the line a
// new random webhook token, which Green API then sends with every call
// (_shared/green-api-webhook-auth/token.ts). Called by the Green API settings
// page on save and by its "refresh webhook settings" button.
import { corsHeaders } from "../_shared/cors.ts";
import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import { requireAuth } from "../_shared/security.ts";
import { serviceClient, type DbClient } from "../_shared/supabase-clients.ts";
import { saveGreenApiSettings } from "./green-settings.ts";
import { callerLine, readConfigureRequest } from "./caller-line.ts";

export type ConfigureDeps = {
  db: Pick<DbClient, "from" | "rpc">;
  authenticate: typeof requireAuth;
  fetch: typeof fetch;
  newToken(): string;
  webhookUrl(): string;
};

/**
 * Configures the line the caller names by instance id and API token: the
 * caller must be a signed-in member of the line's tenant (or a super admin)
 * and send the line's stored API token. The token is stored only after Green
 * API saved it; a line whose new token was not stored keeps working, its calls
 * logged as tokenless, until the next refresh.
 */
export async function configureGreenApi(
  req: Request,
  deps: ConfigureDeps = defaultDeps(),
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await deps.authenticate(req);
  if (caller?.kind !== "user" || !caller.userId) {
    return reply({ error: "Unauthorized" }, 401);
  }

  const body = await readConfigureRequest(req);
  if (!body) {
    return reply(
      {
        error:
          "Missing instanceId and apiToken, or integrationId for webhook refresh",
      },
      400,
    );
  }

  const line = await callerLine(deps.db, body, caller.userId);
  if (line === "lookup_failed") {
    return reply({ error: "Failed to configure Green API" }, 500);
  }
  if (!line) {
    return reply({ error: "Not allowed" }, 403);
  }

  const token = deps.newToken();
  const saved = await saveGreenApiSettings(deps, line, token);
  if (!saved) {
    return reply({ error: "Failed to configure Green API" }, 502);
  }

  const { error } = await deps.db.rpc("store_green_api_webhook_token", {
    p_integration_id: line.id,
    p_token: token,
  });
  if (error) {
    console.error("[configure-green-api] webhook token not stored", {
      integration_id: line.id,
      error: error.message,
    });
    return reply({ error: "Webhook token was not saved" }, 500);
  }

  return reply({
    success: true,
    message: "Webhook settings configured successfully",
  });
}

/** The service client, the caller check, the network and a 256-bit random token. */
function defaultDeps(): ConfigureDeps {
  return {
    db: serviceClient(),
    authenticate: requireAuth,
    fetch: (input, init) => fetch(input, init),
    newToken: randomToken,
    webhookUrl: () => publicFunctionUrl("green-api-webhook"),
  };
}

/** A JSON reply with the CORS headers the browser needs. */
function reply(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

/** 32 random bytes as hex. */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
