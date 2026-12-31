import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { OrgVoiceAgent } from "../_shared/org-voice-agent/store.ts";
import {
  accounts,
  ORG_KEY,
  ORG_OPENAI_KEY,
  OUR_KEY,
  TEMPLATE,
  withVoices,
} from "./accounts.test-fixture.ts";
import { type AgentReport, type Deps, handleOrgVoiceAgent } from "./handler.ts";

const ORG = "11111111-1111-4111-8111-111111111111";
const DALIT = "MEuFCMd6dNJqQaLoEa8r";
const KEYS = { openai_api_key: ORG_OPENAI_KEY, elevenlabs_api_key: ORG_KEY };

/** A press of the button, against these accounts; `saved` keeps the org's row between presses. */
function button(
  fake: ReturnType<typeof accounts>,
  deps: Partial<Deps> = {},
  saved = new Map<string, OrgVoiceAgent>(),
) {
  const all: Deps = {
    caller: () => Promise.resolve("admin"),
    isSuperAdmin: (id) => Promise.resolve(id === "admin"),
    savedSettings: (id) => Promise.resolve(id === ORG ? KEYS : {}),
    savedAgent: (id) => Promise.resolve(saved.get(id) ?? null),
    save: (id, agent) => {
      saved.set(id, agent);
      return Promise.resolve();
    },
    template: { apiKey: OUR_KEY, agentId: "agent_ours" },
    fetcher: fake.fetcher,
    ...deps,
  };
  return { saved, press: () => handleOrgVoiceAgent({ tenant_id: ORG }, all) };
}

async function reportOf(press: () => ReturnType<typeof handleOrgVoiceAgent>) {
  const { status, body } = await press();
  assertEquals(status, 200);
  return body as AgentReport;
}

Deno.test(
  "the org's account gets the agent, its tools and its voices",
  async () => {
    const fake = accounts();
    const { press, saved } = button(fake);
    const report = await reportOf(press);

    assertEquals(report.ready, true);
    assertEquals([report.openai, report.elevenlabs], ["ok", "ok"]);
    assertEquals(report.plan, { tier: "creator", used: 10, limit: 100 });
    assertEquals([report.voices.length, report.missingVoices.length], [4, 0]);
    assertEquals(saved.get(ORG)?.agentId, "agents_1");
    assertEquals(saved.get(ORG)?.voices.dalit, DALIT);
    assertEquals(fake.org.agents.get("agents_1"), {
      name: "שיחה קולית – AIOS",
      conversation_config: {
        tts: { model_id: "eleven_v4_turbo", voice_id: DALIT },
        conversation: { max_duration_seconds: 600 },
        agent: {
          language: "he",
          prompt: { llm: "gemini", tool_ids: ["tools_1", "tools_2"] },
        },
      },
      platform_settings: {
        overrides: TEMPLATE.platform_settings.overrides,
        auth: { enable_auth: true },
      },
    });
    assertEquals(
      fake.calls.filter((c) => c.startsWith("ours") && !c.includes(" GET ")),
      [],
    );
  },
);

Deno.test("a second press updates the same agent and tools", async () => {
  const fake = accounts();
  const { press, saved } = button(fake);
  await press();
  // ElevenLabs returns a tool as { id, tool_config }, which is also what was sent.
  await reportOf(press);
  assertEquals([fake.org.agents.size, fake.org.tools.size], [1, 2]);
  assertEquals(saved.get(ORG)?.agentId, "agents_1");
});

Deno.test("an agent that is gone from the account is made again", async () => {
  const fake = accounts();
  const gone = new Map([[ORG, { agentId: "gone", voices: {} }]]);
  const { press, saved } = button(fake, {}, gone);
  assertEquals((await reportOf(press)).ready, true);
  assertEquals(saved.get(ORG)?.agentId, "agents_1");
});

Deno.test(
  "a plan that gives no voices is reported, and nothing is made",
  async () => {
    const fake = accounts({ refuse: "/voices/add/" });
    const { press, saved } = button(fake);
    const report = await reportOf(press);
    assertEquals(report.ready, false);
    assertStringIncludes(report.problem ?? "", "upgrade your plan");
    assertEquals(
      [fake.org.agents.size, fake.org.tools.size, saved.size],
      [0, 0, 0],
    );
  },
);

Deno.test("a copy that fails midway leaves nothing behind", async () => {
  const refused = withVoices(accounts({ refuse: "/agents/create" }));
  assertEquals((await reportOf(button(refused).press)).ready, false);
  assertEquals(refused.org.tools.size, 0);

  const unsaved = accounts();
  const { press } = button(unsaved, {
    save: () => Promise.reject(new Error("db down")),
  });
  assertEquals(await press(), { status: 500, body: { error: "failed" } });
  assertEquals([unsaved.org.agents.size, unsaved.org.tools.size], [0, 0]);
});

Deno.test("what is tied to AIOS's account is never copied", async () => {
  const template = structuredClone(TEMPLATE);
  template.conversation_config.agent.prompt.tools[0].type = "webhook";
  const fake = accounts({ template });
  const report = await reportOf(button(fake).press);
  assertStringIncludes(report.problem ?? "", "cannot be copied: ask_carmen");
  assertEquals(fake.org.tools.size, 0);
});

Deno.test("a saved value that is no key is not sent to anyone", async () => {
  const fake = accounts();
  const { press } = button(fake, {
    savedSettings: () =>
      Promise.resolve({
        openai_api_key: "autofilled",
        elevenlabs_api_key: "x",
      }),
  });
  const report = await reportOf(press);
  assertEquals(
    [report.openai, report.elevenlabs, report.ready],
    ["not_a_key", "not_a_key", false],
  );
  assertEquals(fake.calls, []);
});

Deno.test("only a super admin may press it", async () => {
  const fake = accounts();
  const owner = button(fake, { caller: () => Promise.resolve("owner") });
  assertEquals((await owner.press()).status, 403);
  const nobody = button(fake, { caller: () => Promise.resolve(null) });
  assertEquals((await nobody.press()).status, 401);
  assertEquals(fake.calls, []);
});

Deno.test("an OpenAI account without credit is reported", async () => {
  const error = { code: "insufficient_quota" };
  const openai = Response.json({ error }, { status: 429 });
  const report = await reportOf(button(accounts({ openai })).press);
  assertEquals([report.openai, report.ready], ["no_credit", true]);
});
