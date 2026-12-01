import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { financeEntries, relationName } from "./tool-contracts-crm.ts";

Deno.test("embedded relation names and finance entries", () => {
  assertStrictEquals(relationName({ name: "Acme" }), "Acme");
  assertStrictEquals(relationName(null), undefined);
  assertEquals<unknown>(
    financeEntries([{ id: "f1", clients: { name: "Acme" } }, null, "x"]),
    [{ id: "f1", clients: { name: "Acme" }, client_name: "Acme" }],
  );
});
