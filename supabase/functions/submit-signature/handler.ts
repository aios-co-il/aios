import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders } from "../_shared/cors.ts";
import { clientIp, isSignToken, type SubmitSignatureBody } from "./request.ts";
import { type PdfOutcome, startSignedPdf } from "./signed-pdf.ts";

const responseHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

/** A JSON answer that is never cached. */
function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders,
  });
}

/** Signs or declines by the signer's token; a completed document gets its signed PDF. */
export async function handleSubmitSignature(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const {
      token,
      signatureData,
      fieldValues,
      action = "sign",
    }: SubmitSignatureBody = await req.json();
    if (!isSignToken(token)) {
      return json({ error: "missing_token" }, 400);
    }
    if (!["sign", "decline"].includes(action)) {
      return json({ error: "invalid_action" }, 400);
    }
    const ip = clientIp(req);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    let result: Record<string, unknown>;
    let pdf: PdfOutcome = { pdfGenerated: false, pdfError: null };

    if (action === "decline") {
      const { data, error } = await supabase.rpc("decline_signature_by_token", {
        _token: token,
        _ip: ip,
      });
      if (error) {
        throw error;
      }
      result = data as Record<string, unknown>;
    } else {
      if (!signatureData) {
        return json({ error: "missing_signature" }, 400);
      }
      const submission = await supabase.rpc("submit_signature_by_token", {
        _token: token,
        _signature_data: signatureData,
        _ip: ip,
        _field_values: fieldValues ?? {},
      });
      if (submission.error) {
        throw submission.error;
      }
      result = submission.data as Record<string, unknown>;
      if (result.document_status === "completed" && result.document_id) {
        pdf = await startSignedPdf(result.document_id);
      }
    }

    return json({ success: true, ...result, ...pdf }, 200);
  } catch (e: unknown) {
    console.error("[submit-signature]", e);
    const message =
      e instanceof Error
        ? e.message
        : (e as { message?: string })?.message || "submission_failed";
    return json({ error: message }, 400);
  }
}
