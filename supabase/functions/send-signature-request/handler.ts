import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { requireSignatureAccess } from "../_shared/signature-access.ts";
import { prepareSignatureDocumentForSigning } from "../_shared/signature/prepare-signing.ts";
import { json, preflight } from "./http.ts";
import type { SendSignatureRequest } from "./request-body.ts";
import { type EmailOutcome, emailSigningLinks } from "./request-emails.ts";

/**
 * Prepares a signature document the caller's RLS shows for signing (a
 * template is cloned for the signer) and, when asked, emails the links.
 */
export async function handleSendSignatureRequest(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return preflight();
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "unauthorized" }, 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return json({ error: "unauthorized" }, 401);
    }

    const body: SendSignatureRequest = await req.json();
    const { documentId, sendEmail = false, leadId, clientId } = body;
    if (!documentId) {
      return json({ error: "missing_document_id" }, 400);
    }

    const tenantId = await requireSignatureAccess(supabase, documentId, {
      clientId,
      leadId,
    });

    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { documentId: targetDocId, signingLinks } =
      await prepareSignatureDocumentForSigning(serviceClient, {
        documentId,
        tenantId,
        createdBy: user.id,
        baseUrl: body.baseUrl,
        recipient: body.recipient,
        contactDetails: body.contactDetails,
        leadId,
        clientId,
        fieldMap: body.fieldMap,
        fieldRequired: body.fieldRequired,
      });

    let emails: Array<EmailOutcome> = [];
    let sent = 0;
    if (sendEmail) {
      ({ emails, sent } = await emailSigningLinks(supabase, serviceClient, {
        userId: user.id,
        documentId: targetDocId,
        tenantId,
        body,
      }));
    }

    return json(
      {
        success: true,
        documentId: targetDocId,
        signingLinks,
        emails,
        emailSent: sent > 0,
        partial: sendEmail && sent > 0 && sent < emails.length,
      },
      200,
    );
  } catch (e: unknown) {
    console.error("[send-signature-request]", e);
    const message = e instanceof Error ? e.message : String(e);
    return json(
      { error: message },
      message === "signature_access_denied" ? 403 : 400,
    );
  }
}
