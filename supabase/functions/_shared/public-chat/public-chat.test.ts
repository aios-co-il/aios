import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { fakeFetch } from "../testing/fake-fetch.ts";
import type { DbClient } from "../supabase-clients.ts";
import { answerOrWait } from "./answer-or-wait.ts";
import {
  jsonChat,
  type JsonChatRequest,
  ModelsUnavailable,
  requestBody,
  stripFence,
} from "./json-chat.ts";
import { outageText, shortReason } from "./outage-alert.ts";
import type { ChatProvider } from "./providers.ts";

const REQUEST: JsonChatRequest = {
  source: "site-chat",
  tenantId: "t1",
  system: "את לילו",
  turns: [{ role: "user", content: "היי" }],
  schemaName: "answer",
  schema: { type: "object" },
  maxTokens: 100,
  timeoutMs: 1000,
  openaiUsdPerM: [1, 1],
};

const PROVIDERS: Array<ChatProvider> = [
  {
    name: "openai",
    url: "https://o/",
    key: "k1",
    model: "gpt",
    strictSchema: true,
  },
  {
    name: "anthropic",
    url: "https://a/",
    key: "k2",
    model: "haiku",
    strictSchema: false,
  },
  {
    name: "google",
    url: "https://g/",
    key: "k3",
    model: "gemini",
    strictSchema: false,
  },
];

function answered(content: string) {
  return { body: { choices: [{ message: { content } }], usage: {} } };
}

function parse(content: unknown): string {
  const value = JSON.parse(String(content));
  if (typeof value.reply !== "string") {
    throw new Error("bad answer");
  }
  return value.reply as string;
}

Deno.test(
  "jsonChat moves to Anthropic when OpenAI is out of credit",
  async () => {
    const fetch = fakeFetch([
      { status: 429, body: { error: { code: "insufficient_quota" } } },
      answered('```json\n{"reply":"שלום"}\n```'),
    ]);
    const result = await jsonChat(
      REQUEST,
      PROVIDERS,
      parse,
      fetch.impl as typeof globalThis.fetch,
    );
    assertEquals(result, { value: "שלום", provider: "anthropic" });
    assertEquals(
      fetch.calls.map((c) => c.url),
      ["https://o/", "https://a/"],
    );
  },
);

Deno.test(
  "jsonChat skips an answer out of format to the next provider",
  async () => {
    const fetch = fakeFetch([
      { status: 500, body: {} },
      answered("לא JSON"),
      answered('{"reply":"מגוגל"}'),
    ]);
    const result = await jsonChat(
      REQUEST,
      PROVIDERS,
      parse,
      fetch.impl as typeof globalThis.fetch,
    );
    assertEquals(result.provider, "google");
  },
);

Deno.test(
  "jsonChat throws ModelsUnavailable when every provider fails",
  async () => {
    const fetch = fakeFetch([{ status: 503, body: {} }]);
    const error = await assertRejects(
      () =>
        jsonChat(
          REQUEST,
          PROVIDERS,
          parse,
          fetch.impl as typeof globalThis.fetch,
        ),
      ModelsUnavailable,
    );
    assertEquals(error.failures.length, 3);
    assertEquals(error.failures[0].startsWith("openai: answered 503"), true);
  },
);

Deno.test(
  "jsonChat with no provider at all throws ModelsUnavailable",
  async () => {
    await assertRejects(() => jsonChat(REQUEST, [], parse), ModelsUnavailable);
  },
);

Deno.test(
  "requestBody enforces the schema on OpenAI and asks for it on a backup",
  () => {
    const strict = requestBody(REQUEST, PROVIDERS[0]);
    assertEquals(
      (strict.response_format as { type: string }).type,
      "json_schema",
    );
    const backup = requestBody(REQUEST, PROVIDERS[1]);
    assertEquals(backup.response_format, undefined);
    const system = (backup.messages as Array<{ content: string }>)[0].content;
    assertEquals(system.includes('{"type":"object"}'), true);
  },
);

Deno.test("stripFence removes a json code fence only", () => {
  assertEquals(stripFence('```json\n{"a":1}\n```'), '{"a":1}');
  assertEquals(stripFence('{"a":1}'), '{"a":1}');
  assertEquals(stripFence(null), null);
});

Deno.test(
  "answerOrWait returns null and alerts once no model answered",
  async () => {
    const alerts: Array<Array<string>> = [];
    const result = await answerOrWait(
      {} as DbClient,
      "t1",
      "onboarding-chat",
      () => Promise.reject(new ModelsUnavailable(["openai: answered 429"])),
      (_db, _tenant, _source, failures) => {
        alerts.push(failures);
        return Promise.resolve();
      },
    );
    assertEquals(result, null);
    assertEquals(alerts, [["openai: answered 429"]]);
  },
);

Deno.test("answerOrWait rethrows other errors", async () => {
  await assertRejects(
    () =>
      answerOrWait(
        {} as DbClient,
        "t1",
        "site-chat",
        () => Promise.reject(new Error("db down")),
        () => Promise.resolve(),
      ),
    Error,
    "db down",
  );
});

Deno.test(
  "outage alert names the chat and hides the provider's raw answer",
  () => {
    assertEquals(
      shortReason(
        'openai: answered 429: {"error":"insufficient_quota sk-abc"}',
      ),
      "openai: שגיאה 429 (נגמר הקרדיט)",
    );
    assertEquals(
      shortReason("google: The signal has been aborted"),
      "google: לא ענה בזמן",
    );
    const text = outageText("onboarding-chat", [
      "anthropic: answered 401: bad key",
    ]);
    assertEquals(text.includes("באונבורדינג"), true);
    assertEquals(text.includes("bad key"), false);
  },
);
