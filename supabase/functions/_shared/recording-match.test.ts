import { assertEquals } from "jsr:@std/assert@1";
import { matchClientFromParticipantEmails } from "./client-email-match.ts";

Deno.test("recording match reuses participant email matching", () => {
  const clients = [{ id: "c1", name: "בילבי", email: "ceo@bilbi.com" }];
  assertEquals(
    matchClientFromParticipantEmails(
      ["host@aios.co.il", "ceo@bilbi.com"],
      clients,
      ["host@aios.co.il"],
    )?.id,
    "c1",
  );
});
