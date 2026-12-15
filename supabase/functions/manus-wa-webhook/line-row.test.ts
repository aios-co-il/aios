import { assertEquals } from "jsr:@std/assert@1";

import { manusLineColumns } from "./line-row.ts";

const line = { id: "line-1", tenant_id: "tenant-1", user_id: "owner-1" };

Deno.test("manusLineColumns", async (t) => {
  await t.step("names the receiving line on a row of its own tenant", () => {
    assertEquals(manusLineColumns(line, "tenant-1"), {
      provider: "manus_wa",
      integration_id: "line-1",
      connection_user_id: "owner-1",
    });
  });

  await t.step(
    "leaves the line out of a row filed under another tenant",
    () => {
      assertEquals(manusLineColumns(line, "tenant-2"), {
        provider: "manus_wa",
        integration_id: null,
        connection_user_id: "owner-1",
      });
    },
  );

  await t.step("keeps a line that has no owner", () => {
    assertEquals(manusLineColumns({ ...line, user_id: null }, "tenant-1"), {
      provider: "manus_wa",
      integration_id: "line-1",
      connection_user_id: null,
    });
  });
});
