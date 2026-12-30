import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { withRuntime } from "../testing/served-handler.ts";
import { keysDb } from "./keys-db.test-fixture.ts";

const AIOS_ENV = {
  OPENAI_API_KEY: "aios-openai",
  GEMINI_API_KEY: "aios-gemini",
  ELEVENLABS_API_KEY: "aios-eleven",
};

function withAiosKeys<T>(run: () => Promise<T>) {
  return withRuntime({ env: AIOS_ENV, fetch }, run);
}

// AIOS's OpenAI secret is read when its module loads.
const { orgKeySettings, payingOpenAiKey } = await withAiosKeys(
  () => import("./key-settings.ts"),
);
const { SYSTEM_AI_TENANT_ID } = await import("../openai/resolve-key.ts");

Deno.test("an org on AIOS's keys gets them, never its own", () =>
  withAiosKeys(async () => {
    const { db } = keysDb({
      t1: { source: "aios", settings: { openai_api_key: "org-openai" } },
    });
    const { source, settings } = await orgKeySettings(db, "t1");
    assertEquals(source, "aios");
    assertEquals(settings.openai_api_key, "aios-openai");
    assertEquals(settings.google_api_key, "aios-gemini");
    assertEquals(settings.elevenlabs_api_key, "aios-eleven");
    assertEquals(await payingOpenAiKey(db, "t1"), "aios-openai");
  }),
);

Deno.test("AIOS's saved billing keys never reach an org", () =>
  withAiosKeys(async () => {
    const { db } = keysDb({
      t1: { source: "aios" },
      [SYSTEM_AI_TENANT_ID]: {
        settings: { openai_admin_api_key: "bill", anthropic_api_key: "claude" },
      },
    });
    const { settings } = await orgKeySettings(db, "t1");
    assertEquals(settings.anthropic_api_key, "claude");
    assertEquals("openai_admin_api_key" in settings, false);
  }),
);

Deno.test(
  "an org on its own keys never gets AIOS's, not even for a missing one",
  () =>
    withAiosKeys(async () => {
      const { db, reads } = keysDb({
        t1: { source: "org", settings: { google_api_key: "org-google" } },
        t2: { source: "org", settings: { openai_api_key: "other-org" } },
      });
      assertEquals(await orgKeySettings(db, "t1"), {
        source: "org",
        settings: { google_api_key: "org-google" },
      });
      assertEquals(await payingOpenAiKey(db, "t1"), null);
      assertEquals(
        reads.every((read) => read.endsWith(" t1")),
        true,
      );
    }),
);

Deno.test(
  "an org nobody chose for keeps its own row for agents and AIOS's OpenAI key",
  () =>
    withAiosKeys(async () => {
      const settings = { openai_api_key: "org-openai" };
      const { db } = keysDb({ t1: { settings } });
      assertEquals(await orgKeySettings(db, "t1"), { source: null, settings });
      assertEquals(await payingOpenAiKey(db, "t1"), "aios-openai");
    }),
);

Deno.test("a failed read is an error, never a silent use of AIOS's keys", () =>
  withAiosKeys(async () => {
    for (const table of ["org_ai_keys", "tenant_integrations"]) {
      const { db } = keysDb({ t1: { source: "org" } }, table);
      await assertRejects(() => orgKeySettings(db, "t1"), Error, "boom");
      await assertRejects(() => payingOpenAiKey(db, "t1"), Error, "boom");
    }
  }),
);
