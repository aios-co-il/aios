// send-signature-from-template: a signed-in user clones a template they can
// see (RLS), prepares it for signing and optionally emails the signer. The
// access check runs on the caller's client before the service role is used.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requireSignatureAccess } from "../_shared/signature-access.ts";
import { cloneSignatureFromTemplate } from "../_shared/signature/clone-template.ts";
import { prepareSignatureDocumentForSigning } from "../_shared/signature/prepare-signing.ts";
import type { SendSignatureFromTemplateBody } from "./request-body.ts";
import { type EmailResults, emailTemplateDocument } from "./template-emails.ts";

const responseHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

/** Serves one request; a thrown error answers 403 for denied access, else 400. */
export async function handleSendFromTemplate(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    return await sendFromTemplate(req);
  } catch (e: unknown) {
    console.error("[send-signature-from-template]", e);
    const message = e instanceof Error ? e.message : String(e);
    return json(
      { error: message },
      message === "signature_access_denied" ? 403 : 400,
    );
  }
}

/** Authenticates, checks access, clones, prepares and optionally emails. */
async function sendFromTemplate(req: Request): Promise<Response> {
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

  const body: SendSignatureFromTemplateBody = await req.json();
  const { templateDocumentId, recipientName, recipientEmail } = body;
  const { sendEmail = false, contactDetails, leadId, clientId } = body;
  if (
    !templateDocumentId ||
    !recipientName?.trim() ||
    !recipientEmail?.trim()
  ) {
    return json({ error: "missing_fields" }, 400);
  }

  const tenantId = await requireSignatureAccess(supabase, templateDocumentId, {
    clientId,
    leadId,
  });
  const serviceClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const documentId = await cloneSignatureFromTemplate(serviceClient, {
    templateDocumentId,
    tenantId,
    createdBy: user.id,
    recipientName: recipientName.trim(),
    recipientEmail: recipientEmail.trim(),
    documentTitle: body.documentTitle?.trim() || undefined,
    contactDetails,
    leadId,
    clientId,
    fieldMap: body.fieldMap,
    fieldRequired: body.fieldRequired,
  });
  const { signingLinks } = await prepareSignatureDocumentForSigning(
    serviceClient,
    {
      documentId,
      tenantId,
      createdBy: user.id,
      baseUrl: body.baseUrl,
      recipient: {
        name: recipientName.trim(),
        email: recipientEmail.trim(),
        phone: contactDetails?.phone,
      },
      contactDetails,
      leadId,
      clientId,
    },
  );

  const { emails, sent }: EmailResults = sendEmail
    ? await emailTemplateDocument(
        supabase,
        serviceClient,
        { userId: user.id, documentId, tenantId },
        body,
      )
    : { emails: [], sent: 0 };

  return json({
    success: true,
    documentId,
    emails,
    emailSent: sent > 0,
    partial: sendEmail && sent > 0 && sent < emails.length,
    signingLinks,
  });
}

/** A JSON response with the CORS and no-store headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders,
  });
}
