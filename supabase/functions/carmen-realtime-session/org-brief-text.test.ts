import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { orgBriefInstructions } from "./org-brief-text.ts";

const brief = {
  agencies: [
    { name: "דורון אקו", shared: false, clients: ["אקו", "M&M"] },
    { name: "שותפים", shared: true, clients: [] },
  ],
  otherClients: ["פרומו"],
  team: [
    { name: "דוד", roles: ["owner"] },
    { name: "רון", roles: [] },
  ],
  today: ["דוד ביקש לשלוח עדכון שבועי ללקוחות"],
};

Deno.test("each agency is listed with its own clients", () => {
  const text = orgBriefInstructions(brief);
  assertStringIncludes(text, "- סוכנות דורון אקו: אקו, M&M");
  assertStringIncludes(
    text,
    "- סוכנות שותפים (סוכנות משותפת): אין לקוחות פעילים",
  );
  assertStringIncludes(text, "- לקוחות בלי סוכנות: פרומו");
  assertStringIncludes(text, "אל תערבבי בין סוכנויות");
});

Deno.test("the team is listed with roles", () => {
  const text = orgBriefInstructions(brief);
  assertStringIncludes(text, "- דוד (owner)");
  assertStringIncludes(text, "- רון\n");
});

Deno.test("today's conversations are included when there are any", () => {
  assertStringIncludes(
    orgBriefInstructions(brief),
    "=== מה כבר דובר היום ===\n- דוד ביקש לשלוח עדכון שבועי ללקוחות",
  );
  assertEquals(
    orgBriefInstructions({ ...brief, today: [] }).includes("מה כבר דובר היום"),
    false,
  );
});

Deno.test("her capabilities say which questions need ask_carmen", () => {
  const text = orgBriefInstructions(brief);
  assertStringIncludes(text, "=== היכולות שלך ===");
  assertStringIncludes(text, "למספרים, סטטוסים ופעולות קראי ל-ask_carmen");
});

Deno.test(
  "she sends WhatsApp through ask_carmen and never refuses before asking it",
  () => {
    // Seen in Production: the voice said it cannot send WhatsApp without asking her brain.
    const text = orgBriefInstructions(brief);
    assertStringIncludes(text, "שליחת וואטסאפ לכל אחד");
    assertStringIncludes(
      text,
      "לעולם אל תגידי שאין לך יכולת או חיבור לפני שביקשת את זה מ-ask_carmen",
    );
  },
);

Deno.test(
  "a hidden call is dialed with the #31# prefix, only on request",
  () => {
    const text = orgBriefInstructions(brief);
    assertStringIncludes(text, "קראי ל-call_phone עם #31# לפני המספר");
    assertStringIncludes(text, "בלי בקשה כזו אל תוסיפי את הקידומת");
  },
);

Deno.test("a reminder rings on the phone when the app has the tool", () => {
  assertStringIncludes(
    orgBriefInstructions(brief),
    "כשיש לך הכלי set_reminder, קבעי איתו כל תזכורת",
  );
});

Deno.test(
  "a call recording is prepared on the phone when the app has the tool",
  () => {
    assertStringIncludes(
      orgBriefInstructions(brief),
      "כשיש לך הכלי share_call_recording",
    );
  },
);

Deno.test("an app is opened on the phone when the app has the tool", () => {
  assertStringIncludes(orgBriefInstructions(brief), "כשיש לך הכלי open_app");
});

Deno.test("a drive is started on the phone when the app has the tool", () => {
  assertStringIncludes(orgBriefInstructions(brief), "כשיש לך הכלי navigate");
});

Deno.test("duplicates on the phone open its own screen", () => {
  assertStringIncludes(orgBriefInstructions(brief), "כשיש לך הכלי tidy_phone");
});

Deno.test("a document on the phone is opened there", () => {
  assertStringIncludes(orgBriefInstructions(brief), "כשיש לך הכלי open_file");
});

Deno.test("printing opens the phone's print screen", () => {
  assertStringIncludes(orgBriefInstructions(brief), "כשיש לך הכלי print_file");
});

Deno.test("a song asked for on a call always goes to the brain", () => {
  const text = orgBriefInstructions(brief);
  assertStringIncludes(text, "קודם open_app עם Spotify");
  assertStringIncludes(text, "גם אם הפתיחה נכשלה, קראי ל-ask_carmen");
  assertStringIncludes(text, "שוב ask_carmen עם אותו שיר");
  assertStringIncludes(text, "רק אחרי ש-ask_carmen ענה כך");
  assertStringIncludes(text, "media_control לא יודע לבחור שיר");
});
