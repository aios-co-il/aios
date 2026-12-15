import { assert, assertEquals, assertFalse } from "jsr:@std/assert@1";

import { intentToolNames } from "./tool-intents.ts";

Deno.test("a chat picture or file request asks for the media link tool", () => {
  for (const text of [
    "תשלחי לי את התמונה ששלח רועי בקבוצה",
    "תני לי קישור לקובץ מהבוקר",
    "את הסרטון מהוואטסאפ של הלקוח תעבירי לדנה",
  ]) {
    const names = intentToolNames(text);
    assert(names.includes("get_whatsapp_media_link"), text);
    assert(names.includes("get_chat_history"), text);
  }
  assertEquals(intentToolNames("מה שלומך"), []);
});

Deno.test("a supplier-invoice question asks for list_supplier_invoices", () => {
  for (const text of [
    "אילו חשבוניות ספק הגיעו החודש?",
    "יש חשבוניות לבדיקה?",
  ]) {
    assert(intentToolNames(text).includes("list_supplier_invoices"), text);
  }
  assertFalse(
    intentToolNames("תוציאי חשבונית ללקוח").includes("list_supplier_invoices"),
  );
});
