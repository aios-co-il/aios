import { assertEquals } from "jsr:@std/assert@1";
import { rankCarmenTriggerSteps } from "./automation-ranking.ts";

Deno.test("Carmen never answers through a sales agent's automation", () => {
  function step(id: string, scope: "tenant_leads" | "all", line?: string) {
    return {
      automation_id: id,
      configuration: { carmen_scope_mode: scope, carmen_integration_id: line },
    };
  }
  const ranked = rankCarmenTriggerSteps(
    [
      step("sales", "tenant_leads", "line-1"),
      step("sales-unpinned", "tenant_leads"),
      step("carmen", "all", "line-1"),
    ],
    "line-1",
    { messageText: "כרמן", phoneNumber: "972501234567" },
  );
  assertEquals(
    ranked.map((row) => row.automation_id),
    ["carmen"],
  );
});
