import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { hashToken } from "./preview.ts";

describe("hashToken", () => {
  it("is the hex SHA-256 the table's check accepts", async () => {
    const hash = await hashToken("abc");

    assertMatch(hash, /^[0-9a-f]{64}$/);
    assertEquals(
      hash,
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
