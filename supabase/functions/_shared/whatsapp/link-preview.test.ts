import { assertEquals } from "jsr:@std/assert@1";
import { greenLinkPreview, showsLinkPreview } from "./link-preview.ts";

Deno.test("a text with an AIOS link has no preview", () => {
  for (const text of [
    "🔗 לסיכום המלא ולמשימות: https://aios.co.il/shared/summary/abc",
    "הדוח: https://aios.co.il/shared/table/abc\nתודה",
    "*https://aios.co.il*",
    "https://staging.aios.co.il/shared/dashboard/abc",
    "https://api.aios.co.il/storage/v1/object/sign/report.pdf",
    "https://example.com ואז https://aios.co.il/shared/table/abc",
  ]) {
    assertEquals(showsLinkPreview(text), false, text);
    assertEquals(greenLinkPreview(text), { linkPreview: false }, text);
  }
});

Deno.test("any other text keeps the provider's default", () => {
  for (const text of [
    "שלום",
    "https://example.com/post",
    "https://acme.aios.co.il/offer",
    "https://aios.co.il.example.com/a",
    "info@aios.co.il",
  ]) {
    assertEquals(showsLinkPreview(text), true, text);
    assertEquals(greenLinkPreview(text), {}, text);
  }
});
