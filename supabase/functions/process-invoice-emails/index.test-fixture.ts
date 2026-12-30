/** A fake network for the handler: Supabase auth and REST, Gmail and OpenAI, with every request recorded. */

export const TENANT = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
export const SUPABASE_URL = "https://project.supabase.test";

/** One request the handler made, with a readable body. */
export type RecordedRequest = { method: string; url: string; body: unknown };

/** Base64url of a few bytes, as Gmail returns attachment data. */
const ATTACHMENT_DATA = "JVBERi0xLjc_-w";

/** An attachment part of a Gmail payload. */
function part(partId: string, mimeType: string, filename: string, id: string) {
  return { partId, mimeType, filename, body: { attachmentId: id } };
}

/** A Gmail message with From, Subject and Date headers. */
function message(from: string, subject: string, parts: Array<unknown>) {
  return {
    payload: {
      mimeType: "multipart/mixed",
      headers: [
        { name: "From", value: from },
        { name: "subject", value: subject },
        { name: "Date", value: "Tue, 25 Nov 2026 09:00:00 +0200" },
      ],
      parts,
    },
  };
}

/** The Gmail messages the scenarios ask for, by id. */
const MESSAGES: Record<string, unknown> = {
  known: message("Cloud Ltd <Billing@Cloud.co>", "חשבונית נובמבר", [
    part("1", "application/pdf", "nov.pdf", "att-known"),
  ]),
  empty: message("friend@mail.co", "שלום", [
    { partId: "0", mimeType: "text/plain", filename: "", body: {} },
  ]),
  brokenAttachment: message("x@y.co", "", [
    part("1", "image/png", "scan.png", "att-missing"),
  ]),
  aiMatch: message("noreply@shop.co", "", [
    part("1", "image/jpeg", "receipt.jpg", "att-ai"),
  ]),
  aiFails: message("noreply@other.co", "קבלה", [
    part("1", "application/pdf", "r.pdf", "att-ai-fail"),
  ]),
};

const OPENAI_TOOL_ANSWER = {
  choices: [
    {
      message: {
        tool_calls: [
          {
            function: {
              arguments: JSON.stringify({
                invoice_name: "קבלה על ציוד",
                invoice_amount: 450.5,
                supplier_name: "Shop",
              }),
            },
          },
        ],
      },
    },
  ],
};

/** A JSON response with a status. */
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Answers one request the way each outside service would. */
function answer(url: URL, body: unknown): Response {
  if (url.pathname === "/auth/v1/user") {
    return json({ id: USER, aud: "authenticated", role: "authenticated" });
  }
  if (url.pathname === "/rest/v1/gmail_tokens") {
    return json({
      user_id: USER,
      access_token: "gmail-token",
      refresh_token: "refresh",
      expires_at: "2099-01-01T00:00:00Z",
    });
  }
  if (url.pathname === "/rest/v1/tenant_users") {
    return json([{ user_id: USER }]);
  }
  if (url.pathname === "/rest/v1/rpc/is_super_admin") {
    return json(false);
  }
  if (url.pathname === "/rest/v1/org_ai_keys") {
    return json([]);
  }
  if (url.pathname === "/rest/v1/suppliers") {
    return json([
      { id: "s-cloud", name: "Cloud", email: "billing@cloud.co" },
      { id: "s-shop", name: "Shop Online", email: null },
    ]);
  }
  if (url.pathname.startsWith("/storage/v1/object/supplier-invoices/")) {
    return json({ Key: url.pathname });
  }
  if (url.hostname === "api.openai.com") {
    const text = JSON.stringify(body);
    return text.includes("att+ai+fail")
      ? json({ error: { message: "rate limited" } }, 429)
      : json(OPENAI_TOOL_ANSWER);
  }
  const attachment = url.pathname.match(
    /\/messages\/([^/]+)\/attachments\/(.+)$/,
  );
  if (attachment) {
    return attachment[2] === "att-missing"
      ? json({ error: { message: "gone" } }, 404)
      : json({ data: `${ATTACHMENT_DATA}${attachment[2]}` });
  }
  const msg = url.pathname.match(/\/messages\/([^/]+)$/);
  if (msg && MESSAGES[msg[1]]) {
    return json(MESSAGES[msg[1]]);
  }
  return json({ error: { message: "Requested entity was not found." } }, 404);
}

/** A fetch that records each request and answers it. */
export function recordingFetch(requests: Array<RecordedRequest>): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const text = request.body ? await request.text() : "";
    const body = readBody(text, request.headers.get("content-type"));
    requests.push({ method: request.method, url: request.url, body });
    return answer(new URL(request.url), body);
  };
}

/** The JSON body, or a short note for form or binary bodies. */
function readBody(text: string, contentType: string | null) {
  if (!text) {
    return null;
  }
  if (contentType?.includes("json")) {
    return JSON.parse(text);
  }
  return `<${contentType}: ${text.length} bytes>`;
}

/** A POST to the function as a signed-in user. */
export function invoiceRequest(body: unknown, method = "POST") {
  return new Request("https://edge.test/process-invoice-emails", {
    method,
    headers: {
      Authorization: "Bearer user-jwt",
      "Content-Type": "application/json",
    },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}
