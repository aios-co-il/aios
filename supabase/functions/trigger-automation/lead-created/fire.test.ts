import { assertEquals } from "jsr:@std/assert@1";
import { fireLeadCreated } from "./fire.ts";

const context = {
  tenantId: "tenant-1",
  depth: 0,
  chain: [],
};

Deno.test("a network failure is reported, not thrown", async () => {
  const failing = (() =>
    Promise.reject(new Error("network down"))) as typeof fetch;
  const fired = await fireLeadCreated(
    { lead_id: "lead-1" },
    {},
    context,
    failing,
  );
  assertEquals(fired, { ok: false, error: "network down" });
});

Deno.test("an error answer is reported with its status", async () => {
  const answering = (() =>
    Promise.resolve(new Response("oops", { status: 502 }))) as typeof fetch;
  const fired = await fireLeadCreated(
    { lead_id: "lead-1" },
    {},
    context,
    answering,
  );
  assertEquals(fired, { ok: false, error: "trigger-automation returned 502" });
});

Deno.test("an existing lead sends nothing", async () => {
  let calls = 0;
  const counting = (() => {
    calls++;
    return Promise.resolve(new Response("{}"));
  }) as typeof fetch;
  const fired = await fireLeadCreated(
    { lead_id: "lead-1", duplicate: true },
    {},
    context,
    counting,
  );
  assertEquals([fired, calls], [null, 0]);
});
