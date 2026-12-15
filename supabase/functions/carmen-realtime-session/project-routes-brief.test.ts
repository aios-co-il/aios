import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { projectRoutesInstructions } from "./project-routes-brief.ts";
import { parseProjectTrigger } from "../_shared/project-routes/match.ts";

Deno.test("no routes add nothing to the call", () => {
  assertEquals(projectRoutesInstructions([]), "");
});

Deno.test(
  "names each project and asks for the request word for word, opening with its word",
  () => {
    const text = projectRoutesInstructions([
      { trigger_word: "CTO", label: "CTO" },
      { trigger_word: "שיווק", label: "מנהל שיווק" },
    ]);
    assertStringIncludes(text, "CTO, שיווק (מנהל שיווק)");
    assertStringIncludes(text, "המילה של הפרויקט ראשונה");
    assertStringIncludes(
      text,
      '"תעבירי ל-CTO לבדוק למה האתר איטי" נשלח כ-"CTO לבדוק למה האתר איטי"',
    );
    assertStringIncludes(text, "התשובה תגיע בצ'אט באפליקציה");
  },
);

Deno.test(
  "the form the call sends opens with the project word, so it routes",
  () => {
    const route = {
      id: "r1",
      tenant_id: "t1",
      owner_user_id: "u1",
      trigger_word: "CTO",
      aliases: [],
      label: "CTO",
      description: null,
      cloud_session_id: "session_x",
      allowed_phones: [],
      emoji: null,
      is_default: false,
      engine: "claude",
    };
    const text = projectRoutesInstructions([route]);
    const sent = text.match(/נשלח כ-"([^"]+)"/)?.[1] ?? "";
    assertEquals(parseProjectTrigger(sent, [route])?.route.id, "r1");
  },
);
