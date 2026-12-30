import { assertEquals } from "jsr:@std/assert@1";
import { DAILY_CAPS, handlePersonaImage } from "./handler.ts";
import { PERSONA_SKIN_SLUGS } from "../_shared/carmen/persona-skins.ts";
import { PERSONA, TENANT, deps, world } from "./handler.test-fixture.ts";

const draft = {
  action: "draft",
  tenantId: TENANT,
  description: "נערה עם שיער כתום",
};
const skins = { action: "skins", tenantId: TENANT, personaId: PERSONA };

Deno.test(
  "refuses a caller outside the org before any picture or cap",
  async () => {
    const w = world({ member: false });
    const reply = await handlePersonaImage(draft, deps(w));
    assertEquals(reply.status, 403);
    assertEquals(
      [w.images.length, w.claims.length, w.uploads.length],
      [0, 0, 0],
    );
  },
);

Deno.test(
  "offers two pictures, stored in the org's own character folder",
  async () => {
    const w = world();
    const reply = await handlePersonaImage(draft, deps(w));
    assertEquals(reply.status, 200);
    const options = reply.body.options as Array<{ path: string; url: string }>;
    assertEquals(options.length, 2);
    for (const option of options) {
      assertEquals(
        option.path.startsWith(`${TENANT}/agent-avatars/personas/drafts/`),
        true,
      );
      assertEquals(option.url, `signed:${option.path}`);
    }
    assertEquals(w.claims, ["draft"]);
  },
);

Deno.test("makes nothing once the org's daily cap is used", async () => {
  const w = world({ capRoom: false });
  assertEquals((await handlePersonaImage(draft, deps(w))).status, 429);
  assertEquals((await handlePersonaImage(skins, deps(w))).status, 429);
  assertEquals([w.images.length, w.uploads.length], [0, 0]);
  assertEquals(DAILY_CAPS.skins, 3);
});

Deno.test(
  "gives skins only to a character the caller can see, with a picture",
  async () => {
    const hidden = world({ visiblePersona: null });
    assertEquals((await handlePersonaImage(skins, deps(hidden))).status, 404);
    const foreign = world({
      visiblePersona: {
        id: PERSONA,
        image_path: "other-org/agent-avatars/personas/x.png",
      },
    });
    assertEquals((await handlePersonaImage(skins, deps(foreign))).status, 404);
    assertEquals([hidden.claims.length, foreign.claims.length], [0, 0]);
  },
);

Deno.test(
  "makes every role skin in the background and stores them as they land",
  async () => {
    const w = world();
    const reply = await handlePersonaImage(skins, deps(w));
    assertEquals(reply.status, 202);
    await Promise.all(w.background);
    const last = w.skinWrites.at(-1) ?? {};
    assertEquals(Object.keys(last).sort(), [...PERSONA_SKIN_SLUGS].sort());
    assertEquals(w.skinWrites.length, 3);
    for (const path of Object.values(last)) {
      assertEquals(
        path.startsWith(`${TENANT}/agent-avatars/personas/${PERSONA}/`),
        true,
      );
    }
  },
);

Deno.test(
  "a remake keeps the skins the character has until new ones land",
  async () => {
    const kept = `${TENANT}/agent-avatars/personas/${PERSONA}/cfo-old.png`;
    const w = world({ currentSkins: { cfo: kept, extra: "x" } });
    const failing = deps(w);
    failing.imageMaker = () =>
      Promise.resolve(() => Promise.reject(new Error("model down")));
    await handlePersonaImage(skins, failing);
    await Promise.all(w.background);
    assertEquals(w.currentSkins, { cfo: kept, extra: "x" });
    assertEquals(w.skinWrites.length, 0);
  },
);

Deno.test("stops when the character's picture changed meanwhile", async () => {
  const w = world({ skinWriteRows: 0 });
  await handlePersonaImage(skins, deps(w));
  await Promise.all(w.background);
  assertEquals(w.skinWrites.length, 0);
  assertEquals(w.images.length, 0);
});
