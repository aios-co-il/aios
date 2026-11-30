import { assertEquals } from "jsr:@std/assert@1";
import { handleRequestWithDependencies } from "./handle.ts";
import { dependencies, request } from "./handle.test-fixture.ts";
import {
  isAutomationRun,
  runMayDecideApprovals,
} from "../approvals/decision-scope.ts";

Deno.test(
  "request normalization cannot turn an automation into an approval chat",
  async (t) => {
    for (const automation_id of [
      [],
      [" "],
      { toString: null },
      { toString: null, valueOf: null },
      true,
    ]) {
      await t.step(JSON.stringify(automation_id), async () => {
        const log: Array<string> = [];
        const response = await handleRequestWithDependencies(
          request({
            automation_id,
            command_text: "כן 1234",
            surface: "internal_chat",
          }),
          dependencies(log, {
            requireAuth: async () => {
              log.push("auth");
              return { kind: "service", userId: null };
            },
          }),
        );
        assertEquals(response.status, 400);
        assertEquals(await response.json(), { error: "Invalid request body" });
        assertEquals(log, ["auth", "client", "tenant"]);
      });
    }

    for (const automation_id of ["a1", 7]) {
      await t.step(`supported ${automation_id}`, async () => {
        const response = await handleRequestWithDependencies(
          request({
            automation_id,
            command_text: "כן 1234",
            surface: "internal_chat",
          }),
          dependencies([], {
            requireAuth: async () => ({ kind: "service", userId: null }),
            handleRunAgent: async (_client, body) => {
              assertEquals(body.automation_id, String(automation_id));
              assertEquals(isAutomationRun(body), true);
              assertEquals(runMayDecideApprovals(body, "internal_chat"), false);
              return new Response("run");
            },
          }),
        );
        assertEquals(response.status, 200);
        assertEquals(await response.text(), "run");
      });
    }
  },
);
