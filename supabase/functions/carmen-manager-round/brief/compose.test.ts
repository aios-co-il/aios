import { assertEquals } from "jsr:@std/assert@1";
import {
  BRIEF_MAX_LINES,
  composeMorningBrief,
  shortQuotes,
} from "./compose.ts";

const now = new Date("2026-11-01T06:00:00Z");
const none = { autoCleared: 0, messages: 0 };
const noDrafts = { count: 0, link: null };
const LINK = "https://aios.test/t/acme/card-drafts";
const TITLE = "☀️ *בוקר טוב דוד, הסיכום של כרמן ל־1.11*";

Deno.test("composeMorningBrief", async (t) => {
  await t.step("says all is well when nothing needs a decision", () => {
    assertEquals(
      composeMorningBrief({
        recipientName: "דוד",
        now,
        decisions: [],
        pendingDrafts: noDrafts,
        team: [],
        activity: none,
      }),
      `${TITLE}\n\n✅ הכל תקין, אין משהו שדורש החלטה שלך.`,
    );
  });

  await t.step(
    "puts each section in its own block, the drafts link on its own line",
    () => {
      const lines = composeMorningBrief({
        recipientName: "דוד",
        now,
        decisions: [{ short_code: 9, summary_he: "ממצא" }],
        pendingDrafts: { count: 30, link: LINK },
        team: [],
        activity: none,
      }).split("\n");

      assertEquals(lines, [
        TITLE,
        "",
        "❗ *מחכה להחלטה שלך*",
        "1️⃣ #9 ממצא",
        "",
        "📝 *30 עדכונים לכרטיסי לקוחות מחכים לאישור*",
        LINK,
      ]);
    },
  );

  await t.step(
    "one draft reads in the singular and stands alone without decisions; without a link it points to the app",
    () => {
      /** The brief's lines for one waiting draft with this link. */
      function brief(link: string | null) {
        return composeMorningBrief({
          recipientName: "דוד",
          now,
          decisions: [],
          pendingDrafts: { count: 1, link },
          team: [],
          activity: none,
        }).split("\n");
      }

      assertEquals(brief(LINK).slice(1), [
        "",
        "📝 *עדכון אחד לכרטיס לקוח מחכה לאישור*",
        LINK,
      ]);
      assertEquals(brief(null).slice(3), ["באפליקציה, בעמוד טיוטות הכרטיסים"]);
    },
  );

  await t.step(
    "lists up to five decisions, the team and what Carmen did, within the line cap",
    () => {
      const decisions = Array.from({ length: 7 }, (_, i) => ({
        short_code: 100 + i,
        summary_he: `ממצא ${i}`,
      }));
      const team = [
        { name: "דנה", open: 1 },
        { name: "יוסי", open: 4 },
        { name: "רונית", open: 2 },
        { name: "גיל", open: 3 },
        { name: "ריק", open: 0 },
      ];
      const lines = composeMorningBrief({
        recipientName: "דוד לוי",
        now,
        decisions,
        pendingDrafts: noDrafts,
        team,
        activity: { autoCleared: 6, messages: 1 },
      }).split("\n");
      assertEquals(lines.length <= BRIEF_MAX_LINES, true);
      assertEquals(lines.slice(1), [
        "",
        "❗ *מחכה להחלטה שלך*",
        "1️⃣ #100 ממצא 0",
        "2️⃣ #101 ממצא 1",
        "3️⃣ #102 ממצא 2",
        "4️⃣ #103 ממצא 3",
        "5️⃣ #104 ממצא 4",
        "ועוד 2 פתוחים במערכת",
        "",
        "👥 *הצוות*",
        "• יוסי: 4 פריטים פתוחים",
        "• גיל: 3 פריטים פתוחים",
        "• רונית: 2 פריטים פתוחים",
        "",
        "✅ *מה עשיתי ב־24 שעות*",
        "6 ממצאים נסגרו · הודעה אחת לצוות",
      ]);
    },
  );

  await t.step("cuts a client's long quote to ten words (aios#1724)", () => {
    const lines = composeMorningBrief({
      recipientName: "דוד",
      now,
      decisions: [
        {
          short_code: 236,
          summary_he:
            'פרימיום umcs: נראה שהלקוח מתלונן בקבוצה ב-9.12 בשעה 09:23: "🎤 חברים, אני מקווה שאתם עובדים על איזושהי תוכנית לשפר את כמות הלידים, כי אני מרגיש שאני בפנסיה. חי…"',
        },
      ],
      pendingDrafts: noDrafts,
      team: [],
      activity: none,
    }).split("\n");

    assertEquals(
      lines[3],
      '1️⃣ #236 פרימיום umcs: נראה שהלקוח מתלונן בקבוצה ב-9.12 בשעה 09:23: "🎤 חברים, אני מקווה שאתם עובדים על איזושהי תוכנית לשפר…"',
    );
  });
});

Deno.test("shortQuotes keeps short quotes and group names whole", () => {
  assertEquals(
    shortQuotes('הקבוצה "שיווק Swaptix -promo" לא משויכת'),
    'הקבוצה "שיווק Swaptix -promo" לא משויכת',
  );
  assertEquals(
    shortQuotes('כתב: "אבל את בטוחה שיספיק לנו זמן?" ועדיין'),
    'כתב: "אבל את בטוחה שיספיק לנו זמן?" ועדיין',
  );
});
