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

Deno.test("a request for another voice asks for change_carmen_voice", () => {
  for (const text of [
    "🎤 את יכולה להחליף את הקול שלך לקול של אילת.",
    "תעברי לקול של דלית",
    "תדברי בקול של דנית",
  ]) {
    assert(intentToolNames(text).includes("change_carmen_voice"), text);
  }
  for (const text of ["תעבירי לי את ההקלטה", "תעני להודעה הקולית של דנה"]) {
    assertFalse(intentToolNames(text).includes("change_carmen_voice"), text);
  }
});

Deno.test("a request for a drive asks for get_navigation_link", () => {
  for (const text of [
    "תנווטי לי לרמת גן",
    "תפתחי ווייז לפגישה עם דנה",
    "לנווט הביתה",
    "ניווט לחיפה",
    "איך מגיעים למשרד של הלקוח?",
    "open Waze to Haifa",
  ]) {
    assert(intentToolNames(text).includes("get_navigation_link"), text);
  }
  for (const text of ["מה שלומך", "כמה לידים הגיעו היום?"]) {
    assertFalse(intentToolNames(text).includes("get_navigation_link"), text);
  }
});

Deno.test("a PDF to sign offers the signature tool", () => {
  for (const text of [
    "תעלי לי את ה-PDF ששלחתי לחתימה",
    "תשימי את ההסכם במערכת כדי שאחתום עליו",
    "put this PDF up for signature",
  ]) {
    assert(intentToolNames(text).includes("create_signature_document"), text);
  }
  for (const text of ["תוסיפי חתימה למייל", "מה המשימות שלי היום"]) {
    assert(!intentToolNames(text).includes("create_signature_document"), text);
  }
});

Deno.test("something to do on the phone asks for run_on_phone", () => {
  for (const text of [
    "תפתחי לי את האפליקציה של הבנק",
    "תפתחי בטלפון את Spotify",
    "יש לי אנשי קשר כפולים",
    "תסדרי כפילויות בתמונות",
    "תגבירי את המוזיקה",
    "תדליקי GPS",
  ]) {
    assert(intentToolNames(text).includes("run_on_phone"), text);
  }
  for (const text of ["תפתחי משימה לדנה", "יש לידים כפולים?"]) {
    assertFalse(intentToolNames(text).includes("run_on_phone"), text);
  }
});
