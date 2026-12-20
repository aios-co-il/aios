import { assertEquals } from "jsr:@std/assert@1";

const ENV = {
  OPENAI_API_KEY: "sk-test",
  SUPABASE_URL: "https://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};

const SYSTEM_TENANT = "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";

Deno.test("resolveOpenAIKey uses AIOS's own key only", async (t) => {
  await t.step(
    "falls back to the system org's llm key, asking for that org's row alone",
    async () => {
      const restoreEnv = setEnv({
        OPENAI_API_KEY: "",
        SUPABASE_URL: "https://db.test",
        SUPABASE_SERVICE_ROLE_KEY: "service-test",
      });
      const realFetch = globalThis.fetch;
      const urls: Array<string> = [];
      globalThis.fetch = (input) => {
        urls.push(new URL(input instanceof Request ? input.url : input).href);
        return Promise.resolve(
          Response.json([{ settings: { openai_api_key: " sk-system-org " } }]),
        );
      };
      try {
        const { resolveOpenAIKey } =
          await import("./resolve-key.ts?system-org-key");
        assertEquals(await resolveOpenAIKey(), "sk-system-org");
        assertEquals(await resolveOpenAIKey(), "sk-system-org");
        assertEquals(urls.length, 1);
        assertEquals(urls[0].includes(`tenant_id=eq.${SYSTEM_TENANT}`), true);
        assertEquals(urls[0].includes("integration_type=eq.llm"), true);
      } finally {
        globalThis.fetch = realFetch;
        restoreEnv();
      }
    },
  );
  await t.step(
    "returns null and logs once when neither the secret nor the system org has a key",
    async () => {
      const restoreEnv = setEnv({
        OPENAI_API_KEY: "",
        SUPABASE_URL: "https://db.test",
        SUPABASE_SERVICE_ROLE_KEY: "service-test",
      });
      const realFetch = globalThis.fetch;
      const realError = console.error;
      const errors: Array<string> = [];
      console.error = (...args: Array<unknown>) =>
        errors.push(JSON.stringify(args));
      globalThis.fetch = () => Promise.resolve(Response.json([]));
      try {
        const { resolveOpenAIKey } =
          await import("./resolve-key.ts?no-env-key");
        assertEquals(await resolveOpenAIKey(), null);
        assertEquals(await resolveOpenAIKey(), null);
        assertEquals(
          errors.filter((e) => e.includes("no OpenAI key")).length,
          1,
        );
      } finally {
        globalThis.fetch = realFetch;
        console.error = realError;
        restoreEnv();
      }
    },
  );
  await t.step("returns the secret when it is set", async () => {
    const restoreEnv = setEnv({ ...ENV, OPENAI_API_KEY: " sk-system " });
    try {
      const { resolveOpenAIKey } =
        await import("./resolve-key.ts?with-env-key");
      assertEquals(await resolveOpenAIKey(), "sk-system");
    } finally {
      restoreEnv();
    }
  });
});

/** Sets environment variables; the returned function restores the old values. */
function setEnv(values: Record<string, string>): () => void {
  const old: Array<[string, string | undefined]> = Object.keys(values).map(
    (key) => [key, Deno.env.get(key)],
  );
  for (const [key, value] of Object.entries(values)) {
    Deno.env.set(key, value);
  }
  return () => {
    for (const [key, value] of old) {
      if (value === undefined) {
        Deno.env.delete(key);
      } else {
        Deno.env.set(key, value);
      }
    }
  };
}
