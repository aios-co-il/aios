import { serviceClient } from "../_shared/supabase-clients.ts";
import { authenticateCaller } from "./caller.ts";
import { corsHeaders, HttpError, jsonResponse } from "./http.ts";
import { findClient, findSumitCredentials, findTenantId } from "./lookups.ts";
import { savePaymentLink } from "./payment-link.ts";
import { createPaymentPage } from "./sumit-api.ts";

interface PaymentRequest {
  clientId: string;
  amount: number;
  description: string;
  sendEmail: boolean;
  expirationDays?: number;
}

/**
 * Creates a Sumit payment page for one of the caller's clients and records it
 * in `payment_links`. A link that cannot be recorded is still returned.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const user = await authenticateCaller(req);
    const supabase = serviceClient();
    const {
      clientId,
      amount,
      description,
      sendEmail,
      expirationDays = 30,
    }: PaymentRequest = await req.json();

    const tenantId = await findTenantId(supabase, user.id);
    const client = await findClient(supabase, tenantId, clientId);
    const credentials = await findSumitCredentials(supabase, tenantId);
    const page = await createPaymentPage(credentials, client, {
      description,
      amount,
      sendEmail,
      expirationDays,
    });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expirationDays);
    const paymentLinkId = await savePaymentLink(supabase, {
      tenant_id: tenantId,
      client_id: clientId,
      amount: amount,
      description: description,
      payment_url: page.paymentUrl,
      sumit_payment_id: page.sumitPaymentId,
      status: "pending",
      send_email: sendEmail,
      expires_at: expiresAt.toISOString(),
      created_by: user.id,
    });

    return jsonResponse(
      {
        success: true,
        paymentUrl: page.paymentUrl,
        paymentId: paymentLinkId || page.sumitPaymentId,
        expiresAt: expiresAt.toISOString(),
        emailSent: sendEmail && !!client.email,
      },
      200,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse({ error: error.message }, error.status);
    }
    console.error("Error creating payment link:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Internal server error";
    return jsonResponse({ error: errorMessage }, 500);
  }
}
