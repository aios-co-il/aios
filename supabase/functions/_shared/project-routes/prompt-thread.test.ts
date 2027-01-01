import { assert, assertStringIncludes } from "jsr:@std/assert@1";
import { buildProjectPrompt } from "./prompt.ts";

/** The prompt of a WhatsApp request to Lilo's project. */
function promptOf(
  args: Partial<Parameters<typeof buildProjectPrompt>[0]>,
): string {
  return buildProjectPrompt({
    label: "לילו",
    content: "תסגרי את זה",
    requestId: "r",
    routeId: "route",
    conversationId: "c",
    tenantId: "t",
    channel: "whatsapp",
    callerName: "David",
    supabaseProjectRef: "",
    projectId: "chan_abc",
    ...args,
  });
}

Deno.test("one conversation with the owner", async (t) => {
  await t.step(
    "the owner's own request says how to keep one conversation",
    () => {
      const prompt = promptOf({ sharedMemory: [] });

      assertStringIncludes(
        prompt,
        "post one short message in this project's main chat",
      );
      assertStringIncludes(prompt, "claude_project_thread('chan_abc')");
      assertStringIncludes(prompt, "claude_project_log('chan_abc', '<ref>'");
    },
  );

  await t.step("a group message or someone else's request says nothing", () => {
    const group = promptOf({ sharedMemory: [], groupSenderRole: "owner" });
    const other = promptOf({ sharedMemory: null });

    assert(!group.includes("claude_project_thread"));
    assert(!other.includes("claude_project_thread"));
  });
});
