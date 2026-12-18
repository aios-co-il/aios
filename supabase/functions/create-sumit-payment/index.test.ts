import { assertEquals } from "jsr:@std/assert@1";
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import {
  happyScenario,
  paymentRequest,
  type RecordedRequest,
  recordingFetch,
  type Scenario,
  SUPABASE_URL,
} from "./index.test-fixture.ts";

const ENV = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

const BODY = {
  clientId: "client-1",
  amount: 1170,
  description: "ריטיינר דצמבר",
  sendEmail: true,
};

/** Runs one request through the real entry and returns the response with every outbound call. */
async function run(request: Request, scenario: Scenario = happyScenario()) {
  const requests: Array<RecordedRequest> = [];
  const time = new FakeTime(new Date("2026-12-11T10:00:00Z"));
  const error = console.error;
  console.error = () => undefined;
  try {
    const response = await withRuntime(
      { env: ENV, fetch: recordingFetch(requests, scenario) },
      async () => {
        const handle = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );
        return await handle(request);
      },
    );
    const text = await response.text();
    return {
      status: response.status,
      cors: response.headers.get("Access-Control-Allow-Headers"),
      body: text ? JSON.parse(text) : null,
      requests,
    };
  } finally {
    console.error = error;
    time.restore();
  }
}

/** The happy scenario with some answers changed. */
function scenario(changes: Partial<Scenario>): Scenario {
  return { ...happyScenario(), ...changes };
}

Deno.test("creates a Sumit payment page and records the link", async (t) => {
  await assertSnapshot(
    t,
    await run(paymentRequest({ ...BODY, expirationDays: 7 })),
  );
});

Deno.test("a link that cannot be saved is still returned", async (t) => {
  await assertSnapshot(
    t,
    await run(paymentRequest(BODY), scenario({ saveFails: true })),
  );
});

Deno.test("Sumit errors are passed on", async (t) => {
  const refused = await run(
    paymentRequest(BODY),
    scenario({
      sumit: {
        status: 200,
        body: { Status: "Error", UserErrorMessage: "כרטיס לא תקין" },
      },
    }),
  );
  const technical = await run(
    paymentRequest(BODY),
    scenario({
      sumit: { status: 500, body: { TechnicalErrorDetails: "timeout" } },
    }),
  );
  const noUrl = await run(
    paymentRequest(BODY),
    scenario({ sumit: { status: 200, body: { Status: "Success", Data: {} } } }),
  );

  await assertSnapshot(t, { refused, technical, noUrl });
});

Deno.test("refusals before Sumit is called", async (t) => {
  const preflight = await run(
    new Request("https://edge.test/x", { method: "OPTIONS" }),
  );
  const noAuth = await run(
    new Request("https://edge.test/x", {
      method: "POST",
      body: JSON.stringify(BODY),
    }),
  );
  const badUser = await run(paymentRequest(BODY), scenario({ user: false }));
  const stranger = await run(
    paymentRequest(BODY),
    scenario({ caller: "stranger" }),
  );
  const noClient = await run(paymentRequest(BODY), scenario({ client: false }));
  const noIntegration = await run(
    paymentRequest(BODY),
    scenario({ integration: null }),
  );
  const noCredentials = await run(
    paymentRequest(BODY),
    scenario({
      integration: { api_key: "k", company_id: null, settings: null },
    }),
  );
  const badJson = await run(paymentRequest("{not json"));

  await assertSnapshot(t, {
    preflight,
    noAuth,
    badUser,
    stranger,
    noClient,
    noIntegration,
    noCredentials,
    badJson,
  });
});

Deno.test(
  "credentials from the settings page or an older settings JSON both work",
  async () => {
    const columns = await run(paymentRequest(BODY));
    const settingsJson = await run(
      paymentRequest(BODY),
      scenario({
        integration: {
          api_key: null,
          company_id: null,
          settings: { api_key: "old-key", company_id: 456 },
        },
      }),
    );

    assertEquals(columns.status, 200);
    assertEquals(sumitCredentials(columns), {
      CompanyID: 123,
      APIKey: "sumit-key",
    });
    assertEquals(settingsJson.status, 200);
    assertEquals(sumitCredentials(settingsJson), {
      CompanyID: 456,
      APIKey: "old-key",
    });
  },
);

Deno.test(
  "the tenant comes from the client, so a user of several tenants and a super admin can create links",
  async () => {
    const member = await run(paymentRequest(BODY));
    const superAdmin = await run(
      paymentRequest(BODY),
      scenario({ caller: "superAdmin" }),
    );
    const stranger = await run(
      paymentRequest(BODY),
      scenario({ caller: "stranger" }),
    );

    assertEquals(member.status, 200);
    assertEquals(superAdmin.status, 200);
    assertEquals(stranger.status, 404);
    assertEquals(stranger.body, { error: "Client not found" });
    assertEquals(
      stranger.requests.some(({ url }) => url.includes("sumit.co.il")),
      false,
    );
  },
);

/** The Credentials block of the request sent to Sumit. */
function sumitCredentials(result: Awaited<ReturnType<typeof run>>) {
  const call = result.requests.find(({ url }) => url.includes("sumit.co.il"));
  const body = call?.body;
  return typeof body === "object" && body !== null
    ? Reflect.get(body, "Credentials")
    : undefined;
}
