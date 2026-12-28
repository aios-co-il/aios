import { assertEquals } from "jsr:@std/assert@1";
import { handleSuggestion, type SuggestionDeps } from "./handler.ts";

const ORG = "11111111-1111-4111-8111-111111111111";

function deps(overrides: Partial<SuggestionDeps> = {}): SuggestionDeps {
  return {
    caller: () => Promise.resolve({ id: "u1" }),
    tenantOf: () => Promise.resolve(ORG),
    enabled: () => true,
    withinDailyLimit: () => Promise.resolve(true),
    correct: () => Promise.reject(new Error("must not be called")),
    ...overrides,
  };
}

function ask(body: unknown): Request {
  return new Request("https://f.test", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

Deno.test("suggests the fixed text in the caller's organization", async () => {
  const calls: Array<unknown> = [];
  const response = await handleSuggestion(
    ask({ text: "שלחי את הדוך", tenant_id: ORG }),
    deps({
      tenantOf: (userId, requested) => {
        calls.push([userId, requested]);
        return Promise.resolve(ORG);
      },
      correct: (text, tenantId) => {
        calls.push([text, tenantId]);
        return Promise.resolve("שלחי את הדוח");
      },
    }),
  );
  assertEquals(await response.json(), {
    enabled: true,
    suggestion: "שלחי את הדוח",
  });
  assertEquals(calls, [
    ["u1", ORG],
    ["שלחי את הדוך", ORG],
  ]);
});

Deno.test("a change of punctuation alone is no suggestion", async () => {
  const response = await handleSuggestion(
    ask({ text: "שלחי את הדוח" }),
    deps({ correct: () => Promise.resolve("שלחי את הדוח.") }),
  );
  assertEquals(await response.json(), { enabled: true, suggestion: null });
});

Deno.test("an organization without suggestions sends no text on", async () => {
  const response = await handleSuggestion(
    ask({ text: "שלחי את הדוך" }),
    deps({ enabled: () => false }),
  );
  assertEquals(await response.json(), { enabled: false, suggestion: null });
});

Deno.test("refusals never reach the model", async (t) => {
  const refusals: Array<[string, unknown, Partial<SuggestionDeps>, number]> = [
    ["no session", { text: "א" }, { caller: () => Promise.resolve(null) }, 401],
    ["empty text", { text: "  " }, {}, 400],
    ["a pasted document", { text: "א".repeat(1_001) }, {}, 400],
    [
      "not a member",
      { text: "א", tenant_id: ORG },
      { tenantOf: () => Promise.resolve(undefined) },
      403,
    ],
    [
      "the day's limit",
      { text: "א" },
      { withinDailyLimit: () => Promise.resolve(false) },
      429,
    ],
  ];
  for (const [what, body, overrides, status] of refusals) {
    await t.step(what, async () => {
      const response = await handleSuggestion(ask(body), deps(overrides));
      assertEquals(response.status, status);
    });
  }
});
