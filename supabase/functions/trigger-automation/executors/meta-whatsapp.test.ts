import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeMetaWhatsappMessage } from "./meta-whatsapp.ts";

/** Rows each table answers with; every query resolves to its table's answer. */
type World = Record<string, unknown>;

/** A query-builder stand-in that records each table it read, in order. */
function fakeDb(world: World, reads: Array<string>) {
  const query = (table: string) => {
    const builder: Record<string, unknown> = {};
    for (const op of ["select", "eq", "in", "or", "order", "limit", "neq"]) {
      builder[op] = () => builder;
    }
    builder.maybeSingle = () => answer(table);
    builder.then = (ok: (v: unknown) => unknown) => answer(table).then(ok);
    return builder;
  };
  const answer = (table: string) => {
    reads.push(table);
    return Promise.resolve(world[table] ?? { data: null, error: null });
  };
  return {
    from: query,
    rpc: (name: string) => answer(`rpc:${name}`),
  };
}

/** Runs the step with fetch stubbed; returns the result and the posted bodies. */
async function run(world: World, config: Record<string, unknown>) {
  const reads: Array<string> = [];
  const posts: Array<{ url: string; body: unknown }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((url: string, init: RequestInit) => {
    posts.push({ url, body: JSON.parse(String(init.body)) });
    return Promise.resolve(new Response(JSON.stringify({ id: "wamid" })));
  }) as typeof fetch;
  try {
    const result = await executeMetaWhatsappMessage(
      fakeDb(world, reads),
      config,
      { phone: "972501234567", contact_name: "Dana", lead_id: "lead-1" },
      "tenant-1",
    );
    return { result, reads, posts };
  } finally {
    globalThis.fetch = realFetch;
  }
}

const OWN_INTEGRATION = {
  tenants: { data: { slug: "acme" } },
  tenant_integrations: {
    data: [{ id: "int-1", tenant_id: "tenant-1", user_id: "user-1" }],
    error: null,
  },
  clients: { data: [], error: null },
};

Deno.test(
  "a template step posts the resolved template to send-meta",
  async () => {
    const { result, reads, posts } = await run(OWN_INTEGRATION, {
      send_mode: "template",
      template_name: "welcome",
      template_variables: ["{{contact_name}}"],
    });
    assertEquals(reads.slice(0, 2), ["tenants", "tenant_integrations"]);
    assertEquals(posts.length, 1);
    assertEquals(
      posts[0].url.endsWith("/functions/v1/send-meta-whatsapp-message"),
      true,
    );
    assertEquals(posts[0].body, {
      tenantId: "tenant-1",
      integrationId: "int-1",
      senderUserId: "user-1",
      phoneNumber: "972501234567",
      clientId: null,
      leadId: "lead-1",
      template: {
        name: "welcome",
        language: "he",
        components: [
          { type: "body", parameters: [{ type: "text", text: "Dana" }] },
        ],
      },
    });
    assertEquals(result.send_mode, "template");
    assertEquals(result.result, { id: "wamid" });
  },
);

Deno.test("a connection not shared with the tenant sends nothing", async () => {
  await assertRejects(
    () =>
      run(
        {
          ...OWN_INTEGRATION,
          tenant_integrations: {
            data: [{ id: "int-2", tenant_id: "other", user_id: "u" }],
            error: null,
          },
          "rpc:tenant_can_use_integration": { data: false, error: null },
        },
        { message_template: "hi" },
      ),
    Error,
    "חיבור Meta WhatsApp לא שותף עם הארגון הזה",
  );
});
