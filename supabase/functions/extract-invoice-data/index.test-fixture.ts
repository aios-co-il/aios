/** A fake network for extract-invoice-data: Supabase REST and storage, and OpenAI, with every request recorded. */

export const SUPABASE_URL = "https://project.supabase.test";
export const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";

/** One request the handler made, with a readable body. */
export type RecordedRequest = { method: string; url: string; body: unknown };

/** Which answers the fake services give; each test changes one. */
export type Scenario = {
  /** Who calls: a tenant member, a super admin from elsewhere, or another tenant's user. */
  caller: "member" | "superAdmin" | "stranger";
  row: boolean;
  file: boolean;
  ai: { status: number; body: unknown };
  suppliers: Array<{ id: string; name: string | null }>;
  updateFails: boolean;
};

/** A tool call answer from OpenAI with these arguments. */
export function toolAnswer(args: string) {
  return {
    choices: [{ message: { tool_calls: [{ function: { arguments: args } }] } }],
  };
}

/** Every service answers as when extraction succeeds. */
export function happyScenario(): Scenario {
  return {
    caller: "member",
    row: true,
    file: true,
    ai: {
      status: 200,
      body: toolAnswer(
        JSON.stringify({
          vendor_name: "Cloud",
          invoice_number: "A-17",
          invoice_date: "2026-11-30",
          total_amount: 117,
          vat_amount: 17,
          suggested_category: "תוכנה",
        }),
      ),
    },
    suppliers: [
      { id: "s-none", name: null },
      { id: "s-cloud", name: "Cloud Services Ltd" },
    ],
    updateFails: false,
  };
}

/** A JSON response with a status. */
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Answers one request the way Supabase or OpenAI would in this scenario. */
function answer(url: URL, method: string, scenario: Scenario): Response {
  if (url.pathname === "/auth/v1/user") {
    return json({ id: USER, aud: "authenticated", role: "authenticated" });
  }
  if (url.pathname === "/rest/v1/tenant_users") {
    return json(scenario.caller === "member" ? [{ user_id: USER }] : []);
  }
  if (url.pathname === "/rest/v1/rpc/is_super_admin") {
    return json(scenario.caller === "superAdmin");
  }
  if (url.pathname === "/rest/v1/invoice_uploads" && method === "GET") {
    return scenario.row
      ? json({
          id: "inv-1",
          file_path: `${TENANT}/a.png`,
          mime_type: null,
          tenant_id: TENANT,
        })
      : json({ code: "PGRST116", message: "no rows" }, 406);
  }
  if (url.pathname === "/rest/v1/invoice_uploads") {
    return scenario.updateFails
      ? json({ code: "23514", message: "check violated" }, 400)
      : new Response(null, { status: 204 });
  }
  if (url.pathname === "/rest/v1/org_ai_keys") {
    return json([]);
  }
  if (url.pathname === "/rest/v1/suppliers") {
    return json(scenario.suppliers);
  }
  if (url.pathname.startsWith("/storage/v1/object/invoices/")) {
    return scenario.file
      ? new Response(new Uint8Array([137, 80, 78, 71, 255]), {
          headers: { "Content-Type": "image/png" },
        })
      : json(
          {
            statusCode: "404",
            error: "not_found",
            message: "Object not found",
          },
          400,
        );
  }
  if (url.hostname === "api.openai.com") {
    const { status, body } = scenario.ai;
    return typeof body === "string"
      ? new Response(body, { status })
      : json(body, status);
  }
  return json({ message: "unexpected" }, 500);
}

/** A fetch that records each request and answers it from the scenario. */
export function recordingFetch(
  requests: Array<RecordedRequest>,
  scenario: Scenario,
): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const text = request.body ? await request.text() : "";
    requests.push({
      method: request.method,
      url: request.url,
      body: text ? JSON.parse(text) : null,
    });
    return answer(new URL(request.url), request.method, scenario);
  };
}

/** A POST to the function with this body, signed in unless told otherwise. */
export function extractRequest(body: string, signedIn = true) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (signedIn) {
    headers.Authorization = "Bearer user-jwt";
  }
  return new Request("https://edge.test/extract-invoice-data", {
    method: "POST",
    headers,
    body,
  });
}
