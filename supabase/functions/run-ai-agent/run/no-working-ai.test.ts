import { assert, assertEquals } from "jsr:@std/assert@1";
import { messagesToDavid } from "./messages-to-david.test-fixture.ts";
import { runFixture } from "./orchestrate.test-fixture.ts";

const NO_CREDIT = { status: 402, body: { error: "credits are depleted" } };
const REFUSED = { status: 401, body: { error: "invalid key" } };
const ALL_KEYS = {
  google_api_key: "fake-google",
  anthropic_api_key: "fake-anthropic",
  openai_api_key: "fake-openai",
};

Deno.test("an org whose Gemini and Claude are out of credit", async (t) => {
  await t.step("is answered by its OpenAI key, with no alert", async () => {
    const { result, calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: [NO_CREDIT, NO_CREDIT],
    });
    assert(result instanceof Response);
    assertEquals((await result.json()).output, "Test response");
    assertEquals(
      calls
        .filter((call) => call.url.includes("/chat/completions"))
        .map((call) => new URL(call.url).hostname),
      [
        "generativelanguage.googleapis.com",
        "api.anthropic.com",
        "api.openai.com",
      ],
    );
    assertEquals(messagesToDavid(calls), []);
  });

  await t.step("alerts once when OpenAI is refused too", async () => {
    const { calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: Array.from({ length: 6 }, () => REFUSED),
    });
    assertEquals(messagesToDavid(calls).length, 1);
  });

  await t.step("stays quiet when a provider was only busy", async () => {
    const { calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: [
        { status: 429, body: { error: "slow down" } },
        ...Array.from({ length: 5 }, () => REFUSED),
      ],
    });
    assertEquals(messagesToDavid(calls), []);
  });
});
