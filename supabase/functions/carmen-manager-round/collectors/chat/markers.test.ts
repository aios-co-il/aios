import { assertEquals } from "jsr:@std/assert@1";
import { onlyAcknowledgements, onlyThanks, readMarkers } from "./markers.ts";

Deno.test("readMarkers", async (t) => {
  await t.step("questions and request verbs are requests", () => {
    for (const text of [
      "אפשר להעלות את המבצע החדש?",
      "מתי עולה הקמפיין",
      "תעדכנו אותי לגבי הבאנר",
      "צריך לשנות את התקציב",
      "בסדר?",
    ]) {
      assertEquals(readMarkers([text]).request, true, text);
    }
  });

  await t.step("thanks, acknowledgements and emoji owe no answer", () => {
    for (const text of ["תודה רבה!", "סבבה 👍", "👍🙏", "אוקיי, קיבלתי", ""]) {
      assertEquals(readMarkers([text]), { request: false, complaint: false });
    }
  });

  await t.step("the client's own commitment is no request", () => {
    for (const text of [
      "🎤 כן, אני סתם שיחקתי עם AI. בסדר. וכן, אנחנו ננסה לשלוח לך במהלך היום תמונה קצת יותר טובה.",
      "אשתדל לעדכן מחר",
      "אני אשלח את הקבצים בערב",
    ]) {
      assertEquals(readMarkers([text]).request, false, text);
    }
  });

  await t.step("a commitment beside a real request is still a request", () => {
    for (const text of [
      "ננסה לשלוח תמונה, אבל צריך לשנות את הבאנר",
      "אשלח מחר. מתי עולה הקמפיין",
      "אני אשלח את הקבצים בערב. נא לבדוק את הקמפיין",
      "ננסה\nנא לבדוק את הקמפיין",
      "ננסה לשלוח תמונה. תעדכנו אותי",
    ]) {
      assertEquals(readMarkers([text]).request, true, text);
    }
  });

  await t.step("complaints use the shared complaint words", () => {
    assertEquals(readMarkers(["תודה", "אני לא מרוצה מהלידים"]), {
      request: false,
      complaint: true,
    });
  });
});

Deno.test("onlyAcknowledgements", async (t) => {
  await t.step("thanks and emoji only; anything else says more", () => {
    assertEquals(onlyAcknowledgements(["תודה רבה!", "👍🙏"]), true);
    assertEquals(onlyAcknowledgements(["תודה", "הלידים שלכם זבל"]), false);
  });
});

Deno.test("onlyThanks", async (t) => {
  await t.step(
    "a receipt ('קיבלתי') is an acknowledgement, not only thanks",
    () => {
      assertEquals(onlyThanks(["תודה רבה!", "👍🙏"]), true);
      assertEquals(onlyAcknowledgements(["קיבלתי, תודה"]), true);
      assertEquals(onlyThanks(["קיבלתי, תודה"]), false);
      assertEquals(onlyThanks(["תודה", "קיבלתי"]), false);
    },
  );
});
