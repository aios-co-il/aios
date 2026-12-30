import { assertEquals } from "jsr:@std/assert@1";
import { keysDb } from "../../_shared/org-keys/keys-db.test-fixture.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";

const AIOS_ENV = {
  OPENAI_API_KEY: "aios-openai",
  GEMINI_API_KEY: "aios-gemini",
};

// AIOS's OpenAI secret is read when its module loads.
const { buildLLMChain } = await withRuntime(
  { env: AIOS_ENV, fetch },
  () => import("./chain.ts"),
);

const ENGINE = "google/gemini-2.5-flash";

Deno.test(
  "an org on its own keys with only an OpenAI one still answers, on it",
  async () => {
    const { db } = keysDb({
      t1: { source: "org", settings: { openai_api_key: "org-openai" } },
    });
    const chain = await buildLLMChain(db, "t1", ENGINE);
    assertEquals(
      chain.map(({ label, key, aiosKey }) => [label, key, aiosKey]),
      [["openai/gpt-5.4-mini", "org-openai", undefined]],
    );
  },
);

Deno.test(
  "an org on AIOS's keys starts on the OpenAI model, all on AIOS's keys",
  () =>
    withRuntime({ env: AIOS_ENV, fetch }, async () => {
      const { db } = keysDb({
        t1: { source: "aios", settings: { openai_api_key: "org-openai" } },
      });
      const chain = await buildLLMChain(db, "t1", ENGINE);
      assertEquals(
        chain.slice(0, 2).map(({ label, key }) => [label, key]),
        [
          ["openai/gpt-5.4-mini", "aios-openai"],
          [ENGINE, "aios-gemini"],
        ],
      );
      assertEquals(
        chain.every((target) => target.aiosKey),
        true,
      );
    }),
);

Deno.test(
  "an org nobody chose for also ends on its own OpenAI key, never on AIOS's",
  async () => {
    const { db } = keysDb({
      t1: { settings: { openai_api_key: "org-openai" } },
      t2: { settings: {} },
    });
    const chain = await buildLLMChain(db, "t1", ENGINE);
    assertEquals(
      chain.map(({ label, key }) => [label, key]),
      [["openai/gpt-5.4-mini", "org-openai"]],
    );
    assertEquals(await buildLLMChain(db, "t2", ENGINE), []);
  },
);
