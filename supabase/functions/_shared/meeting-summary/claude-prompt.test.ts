import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { buildClaudeSummaryPrompt } from "./claude-prompt.ts";
import { MEETING_SUMMARY_SYSTEM_PROMPT } from "../meeting-summary-prompts.ts";

const REQUEST = "11111111-2222-3333-4444-555555555555";

Deno.test(
  "the summary prompt names the transcript call, the reply call and the rules",
  () => {
    const prompt = buildClaudeSummaryPrompt({
      requestId: REQUEST,
      targetName: "דנטיק",
      recordingInfo: "נושא הפגישה: קמפיין",
      focusPrompt: "",
      supabaseProjectRef: "abc",
    });

    assertStringIncludes(prompt, "סכם את הפגישה: דנטיק");
    assertStringIncludes(
      prompt,
      `select public.claude_meeting_transcript('${REQUEST}'::uuid);`,
    );
    assertStringIncludes(
      prompt,
      `select public.claude_project_reply('${REQUEST}'::uuid, $summary$<the summary>$summary$);`,
    );
    assertStringIncludes(prompt, "on Supabase project abc");
    assertEquals(prompt.endsWith(MEETING_SUMMARY_SYSTEM_PROMPT), true);
    assertEquals(prompt.includes("דגשים שהמשתמש ביקש"), false);
  },
);

Deno.test("the summary prompt carries the user's focus points", () => {
  const prompt = buildClaudeSummaryPrompt({
    requestId: REQUEST,
    targetName: "דנטיק",
    recordingInfo: "",
    focusPrompt: "תקציב",
    supabaseProjectRef: "",
  });

  assertStringIncludes(prompt, "דגשים שהמשתמש ביקש: תקציב");
});
