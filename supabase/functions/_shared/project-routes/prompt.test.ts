import { assert, assertStringIncludes } from "jsr:@std/assert@1";
import type { SharedMemoryItem } from "../carmen/shared-memory.ts";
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

  await t.step("gives the owner's whole memory, open work included", () => {
    const text = withMemory([
      memoryItem("medium", "open.whatsapp-round", "סבב וואטסאפ, אצל לילו"),
      memoryItem("short", "daily.morning-brief", "☀️ *בוקר טוב דוד*"),
      memoryItem("long", "rules.format", "שורות קצרות"),
    ]);

    assertStringIncludes(text, "[open · open.whatsapp-round · לילו, updated ");
    assertStringIncludes(text, "] סבב וואטסאפ, אצל לילו");
    assertStringIncludes(text, "☀️ *בוקר טוב דוד*");
    assertStringIncludes(text, "שורות קצרות");
    assert(!prompt.includes("Shared memory"));
  });

  await t.step("sends a status question to the live source", () => {
    const text = withMemory([
      memoryItem("short", "daily.pulse", "17 דורשים טיפול"),
    ]);

    assertStringIncludes(text, "check the live");
    assertStringIncludes(text, "Say when you checked");
    assert(!text.includes("without checking"));
  });

  await t.step("says how to open and close work, with the project's id", () => {
    const text = withMemory([]);

    assertStringIncludes(text, "(nothing saved yet)");
    assertStringIncludes(
      text,
      "claude_project_remember('chan_abc', 'medium', 'open.<subject>'",
    );
    assertStringIncludes(text, "claude_project_finish('chan_abc', '<subject>'");
  });

  await t.step("keeps a long memory short and says what is left", () => {
    const text = withMemory([
      ...Array.from({ length: 60 }, (_, i) =>
        memoryItem("medium", `work.${i}`, `${i}`.padEnd(900, "א")),
      ),
    ]);

    assertStringIncludes(
      text,
      "more: select public.claude_project_memory('chan_abc');",
    );
    assert(text.length - withMemory([]).length < 4200);
  });

  await t.step("sends a WhatsApp round to check the oldest stale work", () => {
    const text = withMemory([
      memoryItem("medium", "open.new", "חדש"),
      { ...memoryItem("medium", "open.old", "ישן"), updated_at: daysAgo(9) },
      { ...memoryItem("medium", "open.older", "ישן"), updated_at: daysAgo(10) },
    ]);

    assertStringIncludes(text, "- 2 open items were not updated for days");
    assertStringIncludes(
      text,
      "The oldest: open.older, open.old. In your next",
    );
    assertStringIncludes(text, "[open · open.new ·");
    assert(!text.includes("[stale"));
    assert(!withMemory([]).includes("were not updated for days"));
  });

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

/** The time `days` ago. */
function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

/** A shared memory item Lilo saved just now. */
function memoryItem(
  scope: SharedMemoryItem["scope"],
  key: string,
  content: string,
): SharedMemoryItem {
  return {
    scope,
    key,
    content,
    source_label: "לילו",
    updated_at: daysAgo(0),
  };
}

/** The prompt of an owner's app request that carries this memory. */
function withMemory(sharedMemory: Array<SharedMemoryItem>): string {
  return buildProjectPrompt({
    label: "לילו",
    content: "לילו מה פתוח?",
    requestId: "r",
    routeId: "route",
    conversationId: "c",
    tenantId: "t",
    channel: "app",
    callerName: "David",
    supabaseProjectRef: "",
    sharedMemory,
    projectId: "chan_abc",
  });
}
