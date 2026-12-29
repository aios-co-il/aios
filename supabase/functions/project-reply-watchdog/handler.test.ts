import { assertEquals } from "jsr:@std/assert@1";
import { createWatchdogHandler, watchdogEnabled } from "./handler.ts";
import type { UnansweredRequest } from "./claim.ts";
import { fakeDb, scopedTo } from "./fake-db.test-fixture.ts";

const REQUEST: UnansweredRequest = {
  id: "req-1",
  tenant_id: "t-1",
  route_id: "r-1",
  reply_whatsapp: null,
  watch: null,
};

function post(): Request {
  return new Request("https://x/functions/v1/project-reply-watchdog", {
    method: "POST",
  });
}

Deno.test("project-reply-watchdog handler", async (t) => {
  await t.step("refuses a caller that is not the service role", async () => {
    const handle = createWatchdogHandler({
      isServiceCaller: () => false,
      enabled: () => true,
      createSupabase: () => fakeDb({}).sb,
      takeOver: () => Promise.resolve("grok"),
      reportSilence: () => Promise.resolve(0),
      resendParked: () => Promise.resolve({ resent: 0, dropped: 0 }),
    });
    assertEquals((await handle(post())).status, 401);
  });

  await t.step("does nothing when switched off", async () => {
    let taken = 0;
    const handle = createWatchdogHandler({
      isServiceCaller: () => true,
      enabled: () => false,
      createSupabase: () => fakeDb({}).sb,
      takeOver: () => {
        taken++;
        return Promise.resolve("grok");
      },
      reportSilence: () => Promise.resolve(0),
      resendParked: () => Promise.resolve({ resent: 0, dropped: 0 }),
    });
    assertEquals(await (await handle(post())).json(), { disabled: true });
    assertEquals(taken, 0);
  });

  await t.step(
    "takes over each claimed request and clears spent text in its org",
    async () => {
      const { sb, calls } = fakeDb({
        carmen_project_requests: [
          { data: [{ id: "req-1", tenant_id: "t-1" }] }, // overdue lookup
          { data: REQUEST }, // claim
          { data: [{ id: "req-0", tenant_id: "t-2" }] }, // spent lookup
          { data: null }, // clear
        ],
      });
      const seen: Array<string> = [];
      const handle = createWatchdogHandler({
        isServiceCaller: () => true,
        enabled: () => true,
        createSupabase: () => sb,
        takeOver: (_sb, request) => {
          seen.push(request.id);
          return Promise.reject(new Error("boom"));
        },
        reportSilence: () => Promise.resolve(2),
        resendParked: () => Promise.reject(new Error("boom")),
      });
      const body = await (await handle(post())).json();
      assertEquals(seen, ["req-1"]);
      assertEquals(body, {
        taken: { "req-1": "error" },
        silent: 2,
        cleared: 1,
        parked: "error",
      });
      assertEquals(scopedTo(calls[1], "t-1"), true);
      assertEquals(scopedTo(calls[3], "t-2"), true);
    },
  );
});

Deno.test("PROJECT_REPLY_WATCHDOG=off is the only off", () => {
  assertEquals(watchdogEnabled({}), true);
  assertEquals(watchdogEnabled({ PROJECT_REPLY_WATCHDOG: "on" }), true);
  assertEquals(watchdogEnabled({ PROJECT_REPLY_WATCHDOG: " OFF " }), false);
});
