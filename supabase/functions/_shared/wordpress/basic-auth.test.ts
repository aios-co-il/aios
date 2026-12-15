import { assertEquals } from "jsr:@std/assert@1";
import { decodeBase64 } from "jsr:@std/encoding@1/base64";
import { wordpressBasicAuth } from "./basic-auth.ts";

function decodeHeader(header: string): string {
  return new TextDecoder().decode(decodeBase64(header.replace(/^Basic /, "")));
}

Deno.test("wordpressBasicAuth", async (t) => {
  await t.step("encodes ASCII credentials like btoa", () => {
    const site = { username: "admin", app_password: "abcd efgh" };

    assertEquals(wordpressBasicAuth(site), `Basic ${btoa("admin:abcd efgh")}`);
  });

  await t.step("encodes non-Latin-1 credentials as UTF-8", () => {
    const site = { username: "מנהל", app_password: "סיסמה 1234" };

    assertEquals(decodeHeader(wordpressBasicAuth(site)), "מנהל:סיסמה 1234");
  });
});
