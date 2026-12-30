import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  parseWhatsappUnsubscribeMode,
  whatsappMailingFooter,
} from "./unsubscribe-mode.ts";

Deno.test("only a stored reply mode drops the link", () => {
  assertStrictEquals(parseWhatsappUnsubscribeMode({ mode: "reply" }), "reply");
  assertEquals(
    [null, undefined, "reply", [], {}, { mode: "none" }, { mode: "link" }].map(
      parseWhatsappUnsubscribeMode,
    ),
    Array(7).fill("link"),
  );
});

Deno.test("each mode's footer offers a way out", () => {
  const url = "https://aios.co.il/unsubscribe/acme?r=r1";
  assert(whatsappMailingFooter("link", url).endsWith(url));
  const reply = whatsappMailingFooter("reply", url);
  assert(reply.endsWith("השיבו: הסר"));
  assert(!reply.includes("http"));
});
