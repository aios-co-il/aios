import { assertEquals } from "jsr:@std/assert@1";
import { senderEmail, senderName } from "./gmail-messages.ts";

Deno.test("the sender's address and name are read from the From header", () => {
  assertEquals(
    senderEmail('"Vercel Inc." <Invoices@Vercel.com>'),
    "invoices@vercel.com",
  );
  assertEquals(
    senderName('"Vercel Inc." <Invoices@Vercel.com>'),
    "Vercel Inc.",
  );
  assertEquals(senderEmail("billing@x.io"), "billing@x.io");
  assertEquals(senderName("billing@x.io"), "billing@x.io");
});
