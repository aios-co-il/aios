import { assertEquals } from "jsr:@std/assert@1";
import type { GmailMessage } from "./gmail-messages.ts";
import { messageLinks, messageText } from "./message-text.ts";

/** Base64url of UTF-8 text, as Gmail encodes part bodies. */
function encoded(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

Deno.test("an HTML-only body becomes text with its links kept", () => {
  const message: GmailMessage = {
    id: "m1",
    payload: {
      mimeType: "multipart/alternative",
      parts: [
        {
          mimeType: "text/html",
          body: {
            data: encoded(
              '<style>p{}</style><p>קבלה על סך &amp; 49$</p><a href="https://pay.stripe.com/receipts/x">View</a>',
            ),
          },
        },
      ],
    },
  };

  const text = messageText(message);

  assertEquals(text.includes("קבלה על סך & 49$"), true);
  assertEquals(text.includes("p{}"), false);
  assertEquals(messageLinks(text, 5), ["https://pay.stripe.com/receipts/x"]);
});
