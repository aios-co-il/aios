import { assertEquals } from "jsr:@std/assert@1";

import { isSkippedRunLog, skipLogMessage } from "./skipped-run-log.ts";

Deno.test("isSkippedRunLog: recognises a message skipLogMessage built", () => {
  assertEquals(
    isSkippedRunLog(skipLogMessage("trigger_config_mismatch")),
    true,
  );
});

Deno.test(
  "isSkippedRunLog: a failed step or a success reached the lead",
  () => {
    assertEquals(isSkippedRunLog("שלב נכשל"), false);
    assertEquals(isSkippedRunLog(null), false);
  },
);
