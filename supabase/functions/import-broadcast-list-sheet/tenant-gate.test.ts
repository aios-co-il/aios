import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const LIST = "44444444-4444-4444-8444-444444444444";
const BODY = {
  listId: LIST,
  sheetId: "sheet-1",
  tenantId: TENANT,
  fieldMap: { Phone: "phone" },
};

Deno.test(
  "import-broadcast-list-sheet refuses a caller outside the tenant, before any write or outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger");

    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(
    `import-broadcast-list-sheet lets a ${caller} through to the sheet`,
    async () => {
      const run = await runGated(ENTRY, BODY, caller);

      assertEquals(run.status, 400);
      assertEquals(
        (run.body as { error: unknown }).error,
        "sheet_fetch_failed",
      );
    },
  );
}
