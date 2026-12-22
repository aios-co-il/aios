import { assertEquals } from "jsr:@std/assert@1";
import { openChatText, whatsappLink } from "./wa-link.ts";

const groups = new Map([
  [
    "111@g.us",
    { name: "M&M שיווק", invite: "https://chat.whatsapp.com/AbC123" },
  ],
  ["222@g.us", { name: 'קבוצה "של"\nלקוח', invite: "javascript:alert(1)" }],
  ["333@g.us", { name: null, invite: null }],
]);
const link = whatsappLink(groups);

Deno.test("a direct chat with an Israeli mobile opens with wa.me", () => {
  assertEquals(link("dm:user-1:524010108"), {
    kind: "url",
    url: "https://wa.me/972524010108",
  });
});

Deno.test("a direct chat with another number has no WhatsApp target", () => {
  assertEquals(link("dm:user-1:312345678"), null);
});

Deno.test("a group opens with its saved invite link", () => {
  assertEquals(link("group:111@g.us"), {
    kind: "url",
    url: "https://chat.whatsapp.com/AbC123",
  });
});

Deno.test("a group without a valid invite link is named, on one line", () => {
  assertEquals(link("group:222@g.us"), {
    kind: "group_name",
    name: "קבוצה של לקוח",
  });
  assertEquals(link("group:333@g.us"), null);
  assertEquals(link("group:unknown@g.us"), null);
});

Deno.test("the AIOS page comes last, in brackets", () => {
  const app = "https://app.test/chat/c1";
  assertEquals(
    openChatText({ kind: "url", url: "https://wa.me/972524010108" }, app),
    " – בוואטסאפ: https://wa.me/972524010108 (במערכת: https://app.test/chat/c1)",
  );
  assertEquals(
    openChatText({ kind: "group_name", name: "M&M" }, null),
    ' – בקבוצת הוואטסאפ "M&M"',
  );
  assertEquals(openChatText(null, app), " – לצ׳אט: https://app.test/chat/c1");
  assertEquals(openChatText(null, null), "");
});
