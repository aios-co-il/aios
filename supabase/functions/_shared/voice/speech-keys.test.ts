import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { keysDb } from "../org-keys/keys-db.test-fixture.ts";
import { orgSpeechKeys } from "./speech-keys.ts";

const settings = { openai_api_key: " sk-org ", elevenlabs_api_key: "" };

Deno.test(
  "an org's keys are read only when it runs on them, for itself",
  async () => {
    const own = keysDb({ t1: { source: "org", settings } });
    assertEquals(await orgSpeechKeys(own.db, "t1"), {
      elevenLabs: null,
      openai: "sk-org",
    });
    assertEquals(own.reads, ["org_ai_keys t1", "tenant_integrations t1"]);

    const aios = keysDb({ t1: { source: "aios", settings } });
    assertEquals(await orgSpeechKeys(aios.db, "t1"), null);
    const unset = keysDb({ t1: { settings } });
    assertEquals(await orgSpeechKeys(unset.db, "t1"), null);
  },
);

Deno.test(
  "a failed read is an error, not a silent use of AIOS's keys",
  async () => {
    const { db } = keysDb({ t1: { source: "org" } }, "org_ai_keys");
    await assertRejects(() => orgSpeechKeys(db, "t1"), Error, "boom");
  },
);
