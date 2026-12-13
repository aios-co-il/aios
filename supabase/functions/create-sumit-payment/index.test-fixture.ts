/** A fake network for create-sumit-payment: Supabase auth and REST, and the Sumit API, with every request recorded. */

export const SUPABASE_URL = "https://project.supabase.test";
export const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";

/** One request the handler made, with its JSON body. */
export type RecordedRequest = { method: string; url: string; body: unknown };

/** Which answers the fake services give; each test changes one. */
export type Scenario = {
  user: boolean;
  /** A member of the client's tenant, a super admin from elsewhere, or another tenant's user. */
  caller: "member" | "superAdmin" | "stranger";
  client: boolean;
  integration: {
    api_key: string | null;
    company_id: string | null;
    settings: Record<string, unknown> | null;
  } | null;
  sumit: { status: number; body: Record<string, unknown> };
  saveFails: boolean;
};

/** Every service answers as when the link is created. */
export function happyScenario(): Scenario {
  return {
    user: true,
    caller: "member",
    client: true,
    integration: { api_key: "sumit-key", company_id: "123", settings: null },
    sumit: {
      status: 200,
      body: {
        Status: "Success",
        Data: {
          PaymentPageUrl: "https://pay.sumit.co.il/p/1",
          PaymentPageID: 987,
        },
      },
    },
    saveFails: false,
  };
}

/** A JSON response with a status. */
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Answers one request the way Supabase or Sumit would in this scenario. */
function answer(url: URL, scenario: Scenario): Response {
  switch (url.pathname) {
    case "/auth/v1/user":
      return scenario.user
        ? json({ id: USER, aud: "authenticated", role: "authenticated" })
        : json({ message: "invalid JWT" }, 401);
    case "/rest/v1/tenant_users":
      return json(scenario.caller === "member" ? [{ user_id: USER }] : []);
    case "/rest/v1/rpc/is_super_admin":
      return json(scenario.caller === "superAdmin");
    case "/rest/v1/clients":
      return scenario.client
        ? json([
            {
              id: "client-1",
              name: 'לקוח בע"מ',
              email: "c@client.co",
              phone: "0501234567",
              contact_name: null,
              tenant_id: TENANT,
            },
          ])
        : json([]);
    case "/rest/v1/tenant_integrations":
      return json(scenario.integration ? [scenario.integration] : []);
    case "/rest/v1/payment_links":
      return scenario.saveFails
        ? json({ code: "42501", message: "denied" }, 403)
        : json({ id: "link-1" }, 201);
    case "/billing/payments/paymentpage/":
      return json(scenario.sumit.body, scenario.sumit.status);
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
    return answer(new URL(request.url), scenario);
  };
}

/** A POST to the function as a signed-in user. */
export function paymentRequest(
  body: unknown,
  headers: Record<string, string> = {},
) {
  return new Request("https://edge.test/create-sumit-payment", {
    method: "POST",
    headers: {
      Authorization: "Bearer user-jwt",
      "Content-Type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
