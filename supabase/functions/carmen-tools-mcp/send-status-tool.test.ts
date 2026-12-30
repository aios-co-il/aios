import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
  guardDb,
  OTHER_TENANT,
  TENANT,
} from "../_shared/client-send/fake-guard-db.ts";
import { sendStatus } from "./send-status-tool.ts";

const LOG = "55555555-5555-4555-8555-555555555555";

Deno.test("a send's outcome is read only by its own tenant", async () => {
  const row = {
    id: LOG,
    tenant_id: TENANT,
    status: "sent",
    error: null,
    files: ["a", "b"],
  };
  const { db } = guardDb({ tables: { claude_send_as_log: [row] } });

  const outcome = await sendStatus(db, TENANT, { log_id: LOG });

  assertEquals([outcome.status, outcome.files], ["sent", 2]);
  await assertRejects(() => sendStatus(db, OTHER_TENANT, { log_id: LOG }));
  await assertRejects(() => sendStatus(db, TENANT, { log_id: "x" }));
});
