import { assertEquals } from "jsr:@std/assert@1";

import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";

/** A leadgen delivery nobody signed, as anyone on the internet can send it. */
function unsignedLeadgen(): Request {
  return new Request(SUPABASE_URL, {
    method: "POST",
    body: JSON.stringify({
      object: "page",
      entry: [
        {
          changes: [
            {
              field: "leadgen",
              value: { leadgen_id: "lg-1", form_id: "form-1", page_id: "p-1" },
            },
          ],
        },
      ],
    }),
  });
}

/** Status, body and outbound requests of one call with no app secret set. */
async function runWithoutSecret(req: Request) {
  const calls: Array<string> = [];
  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "service-key",
        META_APP_SECRET: null,
        FACEBOOK_APP_SECRET: null,
        META_WEBHOOK_VERIFY_TOKEN: "verify-me",
      },
      fetch: (input: string | URL | Request) => {
        calls.push(new Request(input).url);
        return Promise.resolve(Response.json([]));
      },
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handle(req);
    },
  );
  return { status: res.status, body: await res.text(), calls };
}

Deno.test({
  name: "facebook-lead-webhook refuses deliveries when no app secret is set",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    assertEquals(await runWithoutSecret(unsignedLeadgen()), {
      status: 503,
      body: "Webhook not configured",
      calls: [],
    });
  },
});

Deno.test({
  name: "facebook-lead-webhook still answers Meta's handshake without a secret",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const res = await runWithoutSecret(
      new Request(
        `${SUPABASE_URL}?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42`,
      ),
    );
    assertEquals([res.status, res.body, res.calls], [200, "42", []]);
  },
});
