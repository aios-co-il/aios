import { assertEquals } from "jsr:@std/assert@1";

import { readWebhookJson } from "./webhook-body.ts";

/** A call to a webhook with this method and raw body. */
function call(method: string, body?: string): Request {
  return new Request("http://fn.test/webhook", { method, body });
}

Deno.test("readWebhookJson", async (t) => {
  await t.step("returns a POST call's JSON object", async () => {
    const read = await readWebhookJson(call("POST", '{"table_id":"t1"}'));

    assertEquals(read, { ok: true, body: { table_id: "t1" } });
  });

  await t.step("passes the reviver to the parser", async () => {
    const read = await readWebhookJson(call("POST", '{"a":"x"}'), (_k, v) =>
      v === "x" ? "y" : v,
    );

    assertEquals(read, { ok: true, body: { a: "y" } });
  });

  await t.step("refuses a GET with 405", async () => {
    const read = await readWebhookJson(call("GET"));

    assertEquals(read, {
      ok: false,
      status: 405,
      error: "Method not allowed",
    });
  });

  for (const [name, body] of [
    ["an empty body", ""],
    ["a body that is not JSON", "{not json"],
    ["a null body", "null"],
    ["an array body", "[1]"],
    ["a string body", '"text"'],
  ]) {
    await t.step(`refuses ${name} with 400`, async () => {
      const read = await readWebhookJson(call("POST", body));

      assertEquals(read, {
        ok: false,
        status: 400,
        error: "Invalid JSON body",
      });
    });
  }
});
