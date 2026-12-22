import { assertEquals } from "jsr:@std/assert@1";
import { matchClientFromParticipantEmails } from "./client-email-match.ts";

const CLIENTS = [
  { id: "c1", name: "בילבי", email: "ceo@bilbi.com" },
  { id: "c2", name: "אקסיטו", email: "team@exito.co.il" },
];

Deno.test(
  "matchClientFromParticipantEmails needs exactly one client email",
  () => {
    assertEquals(
      matchClientFromParticipantEmails(
        ["david@aios.co.il", "ceo@bilbi.com"],
        CLIENTS,
        ["david@aios.co.il"],
      ),
      CLIENTS[0],
    );
    assertEquals(
      matchClientFromParticipantEmails(
        ["ceo@bilbi.com", "team@exito.co.il"],
        CLIENTS,
        [],
      ),
      null,
    );
    assertEquals(
      matchClientFromParticipantEmails(["david@aios.co.il"], CLIENTS, []),
      null,
    );
  },
);

Deno.test("an email two clients share identifies neither", () => {
  const shared = [
    { id: "c1", name: "בילבי", email: "owner@group.com" },
    { id: "c2", name: "אקסיטו", email: "Owner@group.com" },
  ];
  assertEquals(
    matchClientFromParticipantEmails(["owner@group.com"], shared),
    null,
  );
});
