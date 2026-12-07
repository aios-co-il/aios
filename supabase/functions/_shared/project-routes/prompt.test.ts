import { assert, assertStringIncludes } from "jsr:@std/assert@1";
import { buildProjectPrompt } from "./prompt.ts";

Deno.test("buildProjectPrompt", async (t) => {
  const prompt = buildProjectPrompt({
    label: "PA",
    content: "מה יש לי מחר ביומן?",
    requestId: "11111111-2222-3333-4444-555555555555",
    routeId: "99999999-8888-7777-6666-555555555555",
    conversationId: "conversation",
    tenantId: "tenant",
    channel: "whatsapp",
    callerName: "David",
    supabaseProjectRef: "nzuaubfalileuihehlso",
  });

  await t.step("opens with the user's own words", () => {
    assert(prompt.startsWith("מה יש לי מחר ביומן?\n"));
  });

  await t.step("names where to answer and how", () => {
    assertStringIncludes(prompt, "conversation_id: conversation");
    assertStringIncludes(prompt, "tenant_id: tenant");
    assertStringIncludes(prompt, "via WhatsApp");
    assertStringIncludes(
      prompt,
      "select public.claude_project_reply('11111111-2222-3333-4444-555555555555'::uuid,",
    );
    assertStringIncludes(prompt, "Supabase project nzuaubfalileuihehlso");
  });

  await t.step("tells a new coordinator how to take the route over", () => {
    assertStringIncludes(
      prompt,
      "select public.claude_project_attach('99999999-8888-7777-6666-555555555555'::uuid,",
    );
  });
});
