import { assertEquals } from "jsr:@std/assert@1";

import { readRequest } from "./read.ts";

/** POST a JSON (or raw) body to readRequest. */
function post(body: unknown) {
  return readRequest(
    new Request("https://example.test", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/** Status and error body of a rejected request. */
async function rejection(result: Awaited<ReturnType<typeof readRequest>>) {
  if (!(result instanceof Response)) {
    throw new Error("expected a rejection");
  }
  return { status: result.status, body: await result.json() };
}

Deno.test("invalid JSON is a 400", async () => {
  assertEquals(await rejection(await post("{")), {
    status: 400,
    body: { error: "invalid json" },
  });
});

Deno.test("tenant_id is required for every action", async () => {
  assertEquals(await rejection(await post({ action: "status" })), {
    status: 400,
    body: { error: "tenant_id is required" },
  });
});

Deno.test("dispatch, complete and cancel need item_id", async () => {
  for (const action of [undefined, "complete", "cancel"]) {
    assertEquals(await rejection(await post({ action, tenant_id: "t" })), {
      status: 400,
      body: { error: "tenant_id and item_id are required" },
    });
  }
});

Deno.test(
  "status, ensure, learn and replace_variation work without item_id",
  async () => {
    for (const action of ["status", "ensure", "learn", "replace_variation"]) {
      const result = await post({ action, tenant_id: "t" });
      if (result instanceof Response) {
        throw new Error(`${action} was rejected`);
      }
      assertEquals(
        [result.action, result.tenantId, result.itemId],
        [action, "t", ""],
      );
    }
  },
);

Deno.test("action defaults to dispatch", async () => {
  const result = await post({ tenant_id: "t", item_id: "i" });
  if (result instanceof Response) {
    throw new Error("rejected");
  }
  assertEquals(result.action, "dispatch");
});
