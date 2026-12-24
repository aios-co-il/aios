import { assertEquals } from "jsr:@std/assert@1";
import { validateFlowTriggerConfig } from "./validate-flow-trigger.ts";

Deno.test("Carmen scope blocks other groups even with an open session", () => {
  assertEquals(
    validateFlowTriggerConfig(
      { carmen_scope_mode: "specific_group", carmen_allowed_group_ids: ["g1"] },
      { group_id: "g2", message_text: "hi" },
      true,
    ),
    { matches: false, reason: "carmen_scope_group_mismatch" },
  );
});

Deno.test(
  "an open Carmen session skips the keyword until the end keyword",
  () => {
    const config = { trigger_keyword: "carmen", end_keyword: "stop" };
    assertEquals(
      validateFlowTriggerConfig(config, { message_text: "hello" }, true),
      { matches: true },
    );
    assertEquals(
      validateFlowTriggerConfig(config, { message_text: "please STOP" }, true),
      { matches: false, reason: "carmen_session_ended" },
    );
    assertEquals(
      validateFlowTriggerConfig(config, { message_text: "hello" }, false),
      { matches: false, reason: "keyword_mismatch" },
    );
  },
);

Deno.test("specific_phones compares the last nine digits", () => {
  const config = {
    source_filter: "specific_phones",
    allowed_phones: ["050-111-2222"],
  };
  assertEquals(
    validateFlowTriggerConfig(config, { sender_phone: "+972501112222" }),
    { matches: true },
  );
  assertEquals(
    validateFlowTriggerConfig(config, { phone: "0529998888" }).reason,
    "specific_phones_not_allowed",
  );
});

Deno.test("a sales agent's automation never runs as a flow", () => {
  assertEquals(
    validateFlowTriggerConfig(
      { carmen_scope_mode: "tenant_leads" },
      { message_text: "היי", phone: "0501234567" },
      true,
    ),
    { matches: false, reason: "carmen_scope_tenant_leads" },
  );
});
