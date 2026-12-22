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

  await t.step("asks for the reply first when no lookup is needed", () => {
    assertStringIncludes(prompt, "make that reply your first tool call");
    assertStringIncludes(prompt, "Look\nthings up first only when");
  });

  await t.step("tells the project how to send files back", () => {
    assertStringIncludes(
      prompt,
      "'<your answer>', array['https://...']::text[]);",
    );
  });

  await t.step(
    "tells the project how to answer by voice and write later",
    () => {
      assertStringIncludes(prompt, "'<your answer>', '{}'::text[], true);");
      assertStringIncludes(
        prompt,
        "select public.claude_project_notify('99999999-8888-7777-6666-555555555555'::uuid, '<message>', false);",
      );
    },
  );

  await t.step("says a voice-note request is answered by voice", () => {
    const spoken = buildProjectPrompt({
      label: "PA",
      content: "תזכירי לי לקנות חלב",
      requestId: "11111111-2222-3333-4444-555555555555",
      routeId: "99999999-8888-7777-6666-555555555555",
      conversationId: "conversation",
      tenantId: "tenant",
      channel: "whatsapp",
      callerName: "David",
      supabaseProjectRef: "",
      voiceNote: true,
    });

    assertStringIncludes(spoken, "The user sent this as a voice note");
    assertStringIncludes(spoken, "your answer goes back as a voice note");
    assert(!prompt.includes("sent this as a voice note"));
  });

  await t.step("tells a new coordinator how to take the route over", () => {
    assertStringIncludes(
      prompt,
      "select public.claude_project_attach('99999999-8888-7777-6666-555555555555'::uuid,",
    );
  });

  await t.step("lists the files the user sent, one link each", () => {
    const withFiles = buildProjectPrompt({
      label: "CTO",
      content: "CTO תסתכל על צילום המסך",
      requestId: "r",
      routeId: "route",
      conversationId: "c",
      tenantId: "t",
      channel: "app",
      callerName: null,
      supabaseProjectRef: "",
      files: [{ name: "screen.png", url: "https://signed/screen" }],
    });
    assertStringIncludes(withFiles, "each link works for 24 hours");
    assertStringIncludes(withFiles, "- screen.png: https://signed/screen");
    assert(!prompt.includes("Files the user sent"));
  });

  await t.step(
    "gives the owner's daily picture and says to answer from it at once",
    () => {
      const withPicture = buildProjectPrompt({
        label: "לילו",
        content: "לילו מה העדכון היומי?",
        requestId: "r",
        routeId: "route",
        conversationId: "c",
        tenantId: "t",
        channel: "app",
        callerName: "David",
        supabaseProjectRef: "",
        dailyPicture: [
          {
            source_label: "כרמן · סיכום בוקר",
            content: "☀️ *בוקר טוב דוד*",
            updated_at: "2026-12-10T06:00:00Z",
          },
        ],
      });
      assertStringIncludes(
        withPicture,
        "[כרמן · סיכום בוקר, updated 10.12 08:00]",
      );
      assertStringIncludes(withPicture, "☀️ *בוקר טוב דוד*");
      assertStringIncludes(withPicture, "answer at once from this");
      assertStringIncludes(withPicture, "claude_project_remember(");
      assert(!prompt.includes("daily picture"));
    },
  );

  await t.step("keeps group answers free of sensitive data", () => {
    const group = (role: "owner" | "client") =>
      buildProjectPrompt({
        label: "CTO",
        content: "מה מצב הקמפיין?",
        requestId: "11111111-2222-3333-4444-555555555555",
        routeId: "99999999-8888-7777-6666-555555555555",
        conversationId: "conversation",
        tenantId: "tenant",
        channel: "whatsapp",
        callerName: "אנה (972521234567)",
        groupSenderRole: role,
        supabaseProjectRef: "nzuaubfalileuihehlso",
      });
    const client = group("client");
    assertStringIncludes(client, "its author is a client's contact");
    assertStringIncludes(client, "Keep out of it anything sensitive");
    assertStringIncludes(client, "Only the owner may start a change");

    const owner = group("owner");
    assertStringIncludes(owner, "Keep out of it anything sensitive");
    assert(!owner.includes("Only the owner may start a change"));
    assert(!prompt.includes("WhatsApp group"));
  });
});
