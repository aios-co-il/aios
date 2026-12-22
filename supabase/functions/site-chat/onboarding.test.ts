import { assert, assertEquals } from "jsr:@std/assert@1";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { offerOnboarding, ONBOARDING_OFFER } from "./onboarding.ts";

type Db = Parameters<typeof offerOnboarding>[0];

Deno.test("a saved lead gets a link to the org's onboarding chat", async () => {
  const db = fakeSupabase({
    onboarding_question_sets: [
      { id: "set-other", tenant_id: "org-2", key: "default" },
      { id: "set-1", tenant_id: "org-1", key: "default" },
    ],
  });

  const offer = await offerOnboarding(db as unknown as Db, "org-1", "lead-1");

  assertEquals(offer.onboarding_offer, ONBOARDING_OFFER);
  assert(/\/onboarding\/[0-9a-f]{64}$/.test(offer.onboarding_url ?? ""));
  const insert = db.inserts.find((i) => i.table === "onboarding_links");
  assertEquals(insert?.rows[0].tenant_id, "org-1");
  assertEquals(insert?.rows[0].lead_id, "lead-1");
  assertEquals(insert?.rows[0].client_id, null);
  assertEquals(insert?.rows[0].question_set_id, "set-1");
  assertEquals(insert?.rows[0].created_by, null);
  assert(
    !(offer.onboarding_url ?? "").includes(String(insert?.rows[0].token_hash)),
  );
});

Deno.test("no question set or a failed insert offers nothing", async () => {
  const empty = fakeSupabase({ onboarding_question_sets: [] });
  assertEquals(await offerOnboarding(empty as unknown as Db, "org-1", "l"), {});

  const failing = fakeSupabase(
    {
      onboarding_question_sets: [
        {
          id: "s",
          tenant_id: "org-1",
          key: "default",
        },
      ],
    },
    { failing: { onboarding_links: "boom" } },
  );
  assertEquals(
    await offerOnboarding(failing as unknown as Db, "org-1", "l"),
    {},
  );
});
