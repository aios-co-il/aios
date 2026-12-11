import { webhookContext } from "./context.ts";
import { processLeadgen } from "./leadgen/process-leadgen.ts";
import { hasValidSignature } from "./request/signature.ts";
import { verifySubscription } from "./request/verify.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Meta's lead ads webhook: GET answers the subscription handshake, POST
 * turns each leadgen change into a lead or a flow run.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const ctx = webhookContext();
  // Prefer META_APP_SECRET (new), fall back to FACEBOOK_APP_SECRET (legacy)
  const facebookAppSecret =
    Deno.env.get("META_APP_SECRET") ?? Deno.env.get("FACEBOOK_APP_SECRET");
  const verifyToken = Deno.env.get("META_WEBHOOK_VERIFY_TOKEN");

  try {
    if (req.method === "GET") {
      return verifySubscription(new URL(req.url), verifyToken);
    }

    if (req.method === "POST") {
      if (!facebookAppSecret) {
        // Without the secret nobody can prove a delivery came from Meta;
        // refuse it (Meta retries) rather than take leads from anyone.
        console.error("facebook-lead-webhook: META_APP_SECRET is not set");
        return new Response("Webhook not configured", { status: 503 });
      }
      const rawBody = await req.text();
      if (
        !(await hasValidSignature(
          rawBody,
          req.headers.get("x-hub-signature-256") ?? "",
          facebookAppSecret,
        ))
      ) {
        return new Response("Invalid signature", { status: 403 });
      }

      const body = JSON.parse(rawBody);
      if (body.object === "page") {
        for (const entry of body.entry || []) {
          for (const change of entry.changes || []) {
            if (change.field === "leadgen") {
              await processLeadgen(ctx, change.value);
            }
          }
        }
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: corsHeaders,
    });
  } catch (error: unknown) {
    console.error("Error in facebook-lead-webhook:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}
