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
  const noTenant = await run(paymentRequest(BODY), scenario({ tenant: false }));
  const noClient = await run(paymentRequest(BODY), scenario({ client: false }));
  const noIntegration = await run(
    paymentRequest(BODY),
    scenario({ integration: null }),
  );
  const noCredentials = await run(
    paymentRequest(BODY),
    scenario({ integration: { settings: { api_key: "k" } } }),
  );
  const badJson = await run(paymentRequest("{not json"));

  await assertSnapshot(t, {
    preflight,
    noAuth,
    badUser,
    noTenant,
    noClient,
    noIntegration,
    noCredentials,
    badJson,
  });
});
