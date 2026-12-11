import { assertSnapshot } from "jsr:@std/testing@1/snapshot";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import {
  invoiceRequest,
  type RecordedRequest,
  recordingFetch,
  SUPABASE_URL,
  TENANT,
} from "./index.test-fixture.ts";

const ENV = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  OPENAI_API_KEY: "openai-key",
};

/** Runs one request through the real entry and returns the response with every outbound call. */
async function run(request: Request, env: Record<string, string | null> = ENV) {
  const requests: Array<RecordedRequest> = [];
  const response = await withRuntime(
    { env, fetch: recordingFetch(requests) },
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
    body: normalize(text ? JSON.parse(text) : null),
    requests: normalize(requests),
  };
}

/** Replaces the random file names so a snapshot is stable. */
function normalize(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value).replace(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,
      (id) => (id === TENANT ? id : "<uuid>"),
    ),
  );
}

/** Silences the handler's expected error logs for one test. */
async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  const error = console.error;
  const warn = console.warn;
  console.error = () => undefined;
  console.warn = () => undefined;
  try {
    return await fn();
  } finally {
    console.error = error;
    console.warn = warn;
  }
}

Deno.test("review: each message becomes rows, skips or errors", async (t) => {
  const result = await quietly(() =>
    run(
      invoiceRequest({
        tenantId: TENANT,
        messageIds: [
          "known",
          "empty",
          "missing",
          "brokenAttachment",
          "aiMatch",
          "aiFails",
        ],
      }),
    ),
  );

  await assertSnapshot(t, result);
});

Deno.test(
  "review without an OpenAI key keeps the email's own values",
  async (t) => {
    const result = await run(
      invoiceRequest({ tenantId: TENANT, messageIds: ["known", "aiMatch"] }),
      { ...ENV, OPENAI_API_KEY: null },
    );

    await assertSnapshot(t, result);
  },
);

Deno.test(
  "store: saved rows' attachments are uploaded as the user",
  async (t) => {
    const result = await quietly(() =>
      run(
        invoiceRequest({
          action: "store",
          tenantId: TENANT,
          files: [{ messageId: "known", partId: "1" }],
        }),
      ),
    );

    await assertSnapshot(t, result);
  },
);

Deno.test("refusals: preflight, no auth header, bad request", async (t) => {
  const preflight = await run(invoiceRequest(null, "OPTIONS"));
  const noAuth = await quietly(() =>
    run(new Request("https://edge.test/x", { method: "POST", body: "{}" })),
  );
  const badRequest = await quietly(() =>
    run(invoiceRequest({ tenantId: "not-a-uuid", messageIds: [] })),
  );

  await assertSnapshot(t, { preflight, noAuth, badRequest });
});
