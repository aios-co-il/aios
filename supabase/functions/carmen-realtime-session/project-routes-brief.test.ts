import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { projectRoutesInstructions } from "./project-routes-brief.ts";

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
    assertStringIncludes(text, "מילה במילה, כשהיא מתחילה במילה של הפרויקט");
    assertStringIncludes(text, '"CTO תבדוק למה..."');
    assertStringIncludes(text, "התשובה תגיע בצ'אט באפליקציה");
  },
);
