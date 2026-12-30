import {
  assert,
  assertNotMatch,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { userAddressLine } from "../_shared/carmen/user-address.ts";
import {
  type SessionContext,
  sessionGreeting,
  sessionInstructions,
} from "./session-context.ts";
import { BUILTIN_PERSONAS } from "../_shared/carmen/personas.ts";
import { connectedGreetings } from "./greetings.ts";

Deno.test("sessionInstructions", async (t) => {
  await t.step(
    "carries the caller's address line for both voice providers",
    () => {
      const text = sessionInstructions(
        {
          agent: null,
          pronunciations: [],
          orgBrief: null,
          lastConversation: null,
          whatsAppChat: null,
          pulseBrief: null,
          projectRoutes: [],
          ownClaude: false,
          sharedMemory: [],
          speaker: null,
        },
        userAddressLine("דוד", "male"),
      );
      assertStringIncludes(text, "דוד");
      assertStringIncludes(text, "לשון זכר");
    },
  );

  await t.step("keeps the pronunciations next to it", () => {
    const text = sessionInstructions(
      {
        agent: null,
        pronunciations: [{ term: "כרמן", spoken: "קַרְמֶן" }],
        orgBrief: null,
        lastConversation: null,
        whatsAppChat: null,
        pulseBrief: null,
        projectRoutes: [],
        ownClaude: false,
        sharedMemory: [],
        speaker: null,
      },
      userAddressLine(null, null),
    );
    assertStringIncludes(text, "קַרְמֶן");
    assertStringIncludes(text, "לשון רבים");
  });

  await t.step("recalls the last conversation", () => {
    const text = sessionInstructions(
      {
        agent: null,
        pronunciations: [],
        orgBrief: null,
        lastConversation: {
          id: "c1",
          title: "פ.ד פסגות",
          updatedAt: "2026-11-08T17:19:09Z",
          turns: [{ role: "user", content: "מה העלות לליד במטא?" }],
        },
        whatsAppChat: null,
        pulseBrief: null,
        projectRoutes: [],
        ownClaude: false,
        sharedMemory: [],
        speaker: null,
      },
      "",
    );
    assertStringIncludes(text, "=== השיחה האחרונה ביניכם (פ.ד פסגות) ===");
    assertStringIncludes(text, "- המשתמש: מה העלות לליד במטא?");
  });

  await t.step("speaks as the character the caller picked", () => {
    const text = sessionInstructions(
      {
        agent: null,
        pronunciations: [],
        orgBrief: null,
        lastConversation: null,
        whatsAppChat: null,
        pulseBrief: null,
        projectRoutes: [],
        ownClaude: false,
        sharedMemory: [],
        speaker: {
          key: "minime",
          persona: BUILTIN_PERSONAS.minime,
          chosenBy: "user",
          gender: "female",
        },
      },
      "",
    );
    assertStringIncludes(text, 'הדמות שהמשתמש בחר עבורך היא "מיני מי"');
    assertStringIncludes(text, "אני מיני מי");
  });

  await t.step("tells the call which Claude projects it can send to", () => {
    const text = sessionInstructions(
      {
        ...withMiniMe(null),
        projectRoutes: [{ trigger_word: "CTO", label: "CTO" }],
      },
      "",
    );
    assertStringIncludes(text, "=== פרויקטים של Claude ===");
    assertStringIncludes(text, 'נשלח כ-"CTO לבדוק למה האתר איטי"');
  });

  await t.step(
    "a caller with their own Claude is sent to it for mail, calendar and Outlook contacts",
    () => {
      // Seen in Production: asked for Outlook contacts, the voice said it only has the phone's.
      const connected = sessionInstructions(
        { ...withMiniMe(null), ownClaude: true },
        "",
      );
      assertStringIncludes(connected, "=== Claude האישי של המשתמש ===");
      assertStringIncludes(connected, "Outlook");
      assertStringIncludes(connected, "קראי מיד ל-ask_carmen");
      assertNotMatch(
        sessionInstructions(withMiniMe(null), ""),
        /Claude האישי של המשתמש/,
      );
      // Their project may take the question before their own Claude, so nothing is promised.
      assertNotMatch(
        sessionInstructions(
          {
            ...withMiniMe(null),
            ownClaude: true,
            projectRoutes: [{ trigger_word: "CTO", label: "CTO" }],
          },
          "",
        ),
        /Claude האישי של המשתמש/,
      );
    },
  );

  await t.step(
    "a caller with their own Claude is not offered campaigns, and hears of a contact only from a search",
    () => {
      // Seen in Production: the contact search was cut off, the voice said it found and did not
      // find the contact without searching again, then offered to check campaigns nobody asked for.
      const connected = sessionInstructions(
        { ...withMiniMe(null), ownClaude: true },
        "",
      );
      assertStringIncludes(connected, "אל תציעי מיוזמתך לבדוק קמפיינים");
      assertStringIncludes(connected, "חיפוש שנקטע או לא החזיר תשובה");
      assertStringIncludes(connected, '"מצאתי" או "לא מצאתי"');
      assertNotMatch(
        sessionInstructions(withMiniMe(null), ""),
        /אל תציעי מיוזמתך לבדוק קמפיינים/,
      );
    },
  );
});

/** A session with nothing loaded but the Mini Me in `gender`, or Carmen for null. */
function withMiniMe(gender: "male" | "female" | null): SessionContext {
  return {
    agent: null,
    pronunciations: [],
    orgBrief: null,
    lastConversation: null,
    whatsAppChat: null,
    pulseBrief: null,
    projectRoutes: [],
    ownClaude: false,
    sharedMemory: [],
    speaker: gender
      ? {
          key: "minime",
          persona: BUILTIN_PERSONAS.minime,
          chosenBy: "organization",
          gender,
        }
      : null,
  };
}

Deno.test("a male character speaks of himself in the masculine", () => {
  const male = sessionInstructions(withMiniMe("male"), "");
  const female = sessionInstructions(withMiniMe("female"), "");
  const carmen = sessionInstructions(withMiniMe(null), "");

  assertStringIncludes(male, "דבר על עצמך בלשון זכר");
  assertStringIncludes(male, 'הדמות שהארגון בחר עבורך היא "מיני מי"');
  assertNotMatch(female, /דבר על עצמך בלשון זכר/);
  assertNotMatch(carmen, /דבר על עצמך בלשון זכר/);
});

Deno.test("the greeting is said by the session's character", () => {
  const miniMe = withMiniMe("male");
  const miniMeLines = connectedGreetings(miniMe.speaker);
  const carmenLines = connectedGreetings(null);

  for (let i = 0; i < 50; i++) {
    assert(miniMeLines.includes(sessionGreeting(miniMe)));
    assert(carmenLines.includes(sessionGreeting(withMiniMe(null))));
  }
});
