import { assertEquals } from "jsr:@std/assert@1";
import { openChatText, whatsappLink } from "./wa-link.ts";

const link = whatsappLink({
  groups: new Map([
    [
      "111@g.us",
      { name: "M&M שיווק", invite: "https://chat.whatsapp.com/AbC123" },
    ],
    ["222@g.us", { name: 'קבוצה "של"\n(לקוח)', invite: "javascript:alert(1)" }],
    ["333@g.us", { name: null, invite: null }],
  ]),
  phones: new Map([
    ["il", ["052-4010108"]],
    ["il-intl", ["+972 52 401 0108"]],
    ["us", ["+1 650 555 0123"]],
  ]),
});

Deno.test(
  "a direct chat with the client's Israeli number opens with wa.me",
  () => {
    for (const clientId of ["il", "il-intl"]) {
      assertEquals(link({ key: "dm:user-1:524010108", clientId }), {
        kind: "url",
        url: "https://wa.me/972524010108",
      });
    }
  },
);

Deno.test(
  "a foreign number sharing the last 9 digits gets no wa.me link",
  () => {
    assertEquals(link({ key: "dm:user-1:505550123", clientId: "us" }), null);
    assertEquals(link({ key: "dm:user-1:524010108", clientId: "none" }), null);
  },
);

Deno.test("a group opens with its saved invite link", () => {
  assertEquals(link({ key: "group:111@g.us", clientId: "c" }), {
    kind: "url",
    url: "https://chat.whatsapp.com/AbC123",
  });
});

Deno.test("a group without a valid invite link is named, on one line", () => {
  assertEquals(link({ key: "group:222@g.us", clientId: "c" }), {
    kind: "group_name",
    name: "קבוצה של לקוח",
  });
  assertEquals(link({ key: "group:333@g.us", clientId: "c" }), null);
  assertEquals(link({ key: "group:unknown@g.us", clientId: "c" }), null);
});

Deno.test("the AIOS page comes last, in brackets", () => {
  const app = "https://app.test/chat/c1";
  assertEquals(
    openChatText({ kind: "url", url: "https://wa.me/972524010108" }, app),
    " – בוואטסאפ: https://wa.me/972524010108 (במערכת: https://app.test/chat/c1)",
  );
  assertEquals(
    openChatText({ kind: "group_name", name: "M&M" }, null),
    " – בקבוצת הוואטסאפ: M&M",
  );
  assertEquals(openChatText(null, app), " – לצ׳אט: https://app.test/chat/c1");
  assertEquals(openChatText(null, null), "");
});
