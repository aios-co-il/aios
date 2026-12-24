import { corsHeaders, RESEND_API_KEY } from "../config.ts";
import { buildResendPayload } from "../payload/build-payload.ts";
import { postResendEmail } from "../resend/post-email.ts";

export async function handleSendResendEmail(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!req.headers.get("Authorization")) {
      return new Response(JSON.stringify({ error: "missing_authorization" }), {
        status: 401,
        headers: corsHeaders,
      });
    }
    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({
          error: "resend_not_configured",
          details: "RESEND_API_KEY secret is missing",
        }),
        { status: 400, headers: corsHeaders },
      );
    }

    const {
      to,
      subject,
      html,
      text,
      fromEmail,
      fromName,
      replyTo,
      headers,
      tags,
      attachments,
    } = await req.json();
    if (!to || !subject || (!html && !text)) {
      return new Response(
        JSON.stringify({
          error: "missing_fields",
          details: "to, subject and html|text are required",
        }),
        { status: 400, headers: corsHeaders },
      );
    }

    const payload = buildResendPayload({
      to,
      subject,
      html,
      text,
      fromEmail,
      fromName,
      replyTo,
      headers,
      tags,
      attachments,
    });

    const { ok, json } = await postResendEmail(payload);

    if (!ok) {
      return new Response(
        JSON.stringify({ error: "resend_error", details: json }),
        { status: 502, headers: corsHeaders },
      );
    }
    const id =
      typeof json === "object" && json !== null && "id" in json
        ? (json as { id?: string }).id
        : undefined;
    return new Response(JSON.stringify({ success: true, id }), {
      status: 200,
      headers: corsHeaders,
    });
  } catch (e) {
    console.error("[send-resend-email]", e);
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}
