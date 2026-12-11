import { assertEquals } from "jsr:@std/assert@1";
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import {
  extractRequest,
  happyScenario,
  type RecordedRequest,
  recordingFetch,
  type Scenario,
  SUPABASE_URL,
  toolAnswer,
} from "./index.test-fixture.ts";

const ENV = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  OPENAI_API_KEY: "openai-key",
};

const BODY = JSON.stringify({ invoice_id: "inv-1" });

/** Runs one request through the real entry and returns the response with every outbound call. */
async function run(
  request: Request,
  changes: Partial<Scenario> = {},
  env: Record<string, string | null> = ENV,
) {
  const requests: Array<RecordedRequest> = [];
  const error = console.error;
  console.error = () => undefined;
  try {
    const response = await withRuntime(
      {
        env,
        fetch: recordingFetch(requests, { ...happyScenario(), ...changes }),
      },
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
  }
}

Deno.test("extracts the fields and links the supplier by name", async (t) => {
  await assertSnapshot(t, await run(extractRequest(BODY)));
});

Deno.test("odd AI answers still mark the invoice processed", async (t) => {
  const noVendor = await run(extractRequest(BODY), {
    ai: {
      status: 200,
      body: toolAnswer(JSON.stringify({ total_amount: 5, description: "x" })),
    },
  });
  const badArguments = await run(extractRequest(BODY), {
    ai: { status: 200, body: toolAnswer("{not json") },
  });
  const noToolCall = await run(extractRequest(BODY), {
    ai: { status: 200, body: {} },
  });
  const noSupplierMatch = await run(extractRequest(BODY), { suppliers: [] });

  await assertSnapshot(t, {
    noVendor,
    badArguments,
    noToolCall,
    noSupplierMatch,
  });
});

Deno.test("AI errors mark the invoice failed", async (t) => {
  const limited = await run(extractRequest(BODY), {
    ai: { status: 429, body: "slow down" },
  });
  const unpaid = await run(extractRequest(BODY), {
    ai: { status: 402, body: "pay" },
  });
  const broken = await run(extractRequest(BODY), {
    ai: { status: 503, body: "down" },
  });

  await assertSnapshot(t, { limited, unpaid, broken });
});

Deno.test("refusals and failures", async (t) => {
  const preflight = await run(
    new Request("https://edge.test/x", { method: "OPTIONS" }),
  );
  const noId = await run(extractRequest("{}"));
  const badJson = await run(extractRequest("{oops"));
  const noKey = await run(
    extractRequest(BODY),
    {},
    { ...ENV, OPENAI_API_KEY: null },
  );
  const noRow = await run(extractRequest(BODY), { row: false });
  const noFile = await run(extractRequest(BODY), { file: false });
  const updateFails = await run(extractRequest(BODY), { updateFails: true });

  await assertSnapshot(t, {
    preflight,
    noId,
    badJson,
    noKey,
    noRow,
    noFile,
    updateFails,
  });
});

Deno.test(
  "only the invoice's tenant or a super admin may have it read",
  async (t) => {
    const stranger = await run(extractRequest(BODY), { caller: "stranger" });
    const superAdmin = await run(extractRequest(BODY), {
      caller: "superAdmin",
    });
    const signedOut = await run(extractRequest(BODY, false));

    assertEquals(stranger.status, 500);
    assertEquals(stranger.body, { error: "invoice not found" });
    assertEquals(
      stranger.requests.some(
        ({ url }) => url.includes("/storage/") || url.includes("openai"),
      ),
      false,
    );
    assertEquals(superAdmin.status, 200);
    assertEquals(signedOut.status, 401);
    await assertSnapshot(t, { stranger, signedOut });
  },
);
