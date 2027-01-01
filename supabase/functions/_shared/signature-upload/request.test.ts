import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { readRequest } from "./request.ts";

const DANA = { name: " Dana Cohen ", email: "dana@example.com" };
const SAME_ADDRESS = { name: "Noam Levi", email: "DANA@example.com" };

const SELF = { name: "Noa Bar", email: "noa@example.com" };

const asked = (more: Record<string, unknown> = {}) => ({
  title: "Service agreement",
  signers: [DANA],
  ...more,
});

Deno.test("a field is a signature of the first signer by default", () => {
  const { signers, fields } = readRequest(
    asked({ fields: [{ page: 1, x: 10, y: 70 }] }),
    SELF,
  );
  assertEquals(signers, [{ name: "Dana Cohen", email: "dana@example.com" }]);
  assertEquals(fields[0].type, "signature");
  assertEquals(fields[0].signerIndex, 0);
});

Deno.test("a wrong argument is refused by name", () => {
  const cases: Array<[Record<string, unknown>, string]> = [
    [{ title: " " }, "title"],
    [{ signers: [] }, "signers"],
    [{ signers: [null] }, "signers[0]"],
    [{ signers: [{ name: "Dana", email: "dana" }] }, "signers[0]"],
    [{ signers: [DANA, SAME_ADDRESS] }, "same email"],
    [{ fields: "bottom" }, "fields"],
    [{ fields: [null] }, "x and y"],
    [{ fields: [{ page: 1, x: "1", y: 1 }] }, "x and y"],
    [{ fields: [{ page: 1, x: 1, y: 1, width: 0 }] }, "width"],
    [{ fields: [{ page: 0, x: 1, y: 1 }] }, "page"],
    [{ fields: [{ page: 1, x: 1, y: 1, signer: 2 }] }, "signer"],
    [{ fields: [{ type: "stamp", page: 1, x: 1, y: 1 }] }, "type"],
  ];
  for (const [change, message] of cases) {
    assertThrows(() => readRequest(asked(change), SELF), Error, message);
  }
});

Deno.test("without signers the person asking is the only one", () => {
  const { signers } = readRequest({ title: "Agreement" }, SELF);
  assertEquals(signers, [SELF]);
  assertThrows(
    () => readRequest({ title: "Agreement" }, { name: "Noa", email: null }),
    Error,
    "signers[0]",
  );
});
