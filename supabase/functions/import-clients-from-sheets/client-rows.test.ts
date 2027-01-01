import { assertEquals } from "jsr:@std/assert@1";
import { collectClients } from "./client-rows.ts";

const HEADERS = ["name", "agency_id"];
const ROWS = [["With agency", "agency-2"], ["Without agency"]];

Deno.test("a row without an agency opens under the default one", () => {
  const { clients, errors } = collectClients(HEADERS, ROWS, "agency-home");
  assertEquals(
    clients.map((client) => client.agency_id),
    ["agency-2", "agency-home"],
  );
  assertEquals(errors, []);
});

Deno.test("a row without an agency is skipped when there is no default", () => {
  const { clients, errors } = collectClients(HEADERS, ROWS, null);
  assertEquals(clients.length, 1);
  assertEquals(errors, ["Row 3: Missing agency ID for client Without agency"]);
});
