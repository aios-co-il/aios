// meta-whatsapp-webhook: the WhatsApp Cloud API (Meta directly, or Kapso
// forwarding for numbers it connected) posts each line's events here:
// account updates, contact and history syncs, delivery statuses and messages.
import {
  serviceClient,
  type DbClient,
} from "../../_shared/supabase-clients.ts";
import { signedSource, type WebhookSource } from "../signature.ts";
import { handleEntryChange } from "./entry-change.ts";
import { verifySubscription } from "./verify-subscription.ts";

const jsonHeaders = { "Content-Type": "application/json" };

type Delivery = {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{ field?: string; value?: object }>;
  }>;
};

/** Handles one webhook call. */
export async function handleRequest(request: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const appSecret =
    Deno.env.get("META_APP_SECRET") ??
    Deno.env.get("FACEBOOK_APP_SECRET") ??
    "";
  const verifyToken = Deno.env.get("META_WHATSAPP_WEBHOOK_VERIFY_TOKEN") ?? "";

  if (request.method === "GET") {
    return verifySubscription(request, verifyToken);
  }
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  if (!supabaseUrl || !serviceKey) {
    console.error("Meta WhatsApp webhook secrets are not configured");
    return new Response("Webhook not configured", { status: 503 });
  }

  const rawBody = await request.text();
  const source = await signedSource(request, rawBody, appSecret, verifyToken);
  if (source === "unconfigured") {
    console.error("Meta WhatsApp webhook secrets are not configured");
    return new Response("Webhook not configured", { status: 503 });
  }
  if (!source) {
    return new Response("Invalid signature", { status: 403 });
  }

  try {
    const payload: Delivery = JSON.parse(rawBody);
    if (payload.object !== "whatsapp_business_account") {
      return new Response(JSON.stringify({ received: true, ignored: true }), {
        headers: jsonHeaders,
      });
    }
    const processed = await handleDelivery(serviceClient(), source, payload);
    return new Response(JSON.stringify({ received: true, processed }), {
      headers: jsonHeaders,
    });
  } catch (error) {
    console.error("meta-whatsapp-webhook error", error);
    return new Response(
      JSON.stringify({ received: true, error: "processing_failed" }),
      { status: 500, headers: jsonHeaders },
    );
  }
}

/** Handles every change of every entry in order; returns messages stored. */
async function handleDelivery(
  admin: DbClient,
  source: WebhookSource,
  payload: Delivery,
): Promise<number> {
  let processed = 0;
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      processed += await handleEntryChange(admin, source, entry.id, {
        field: String(change.field ?? ""),
        value: change.value ?? {},
      });
    }
  }
  return processed;
}
