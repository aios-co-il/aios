import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
  minimePackMeetingBotUrl,
  minimePackPortraitUrl,
  minimePackRoleSlug,
  minimePackMainUrl,
  orgMinimePack,
  parseOrgMinimePack,
} from "./minime-packs.ts";

Deno.test("parseOrgMinimePack defaults to classic", () => {
  assertEquals(parseOrgMinimePack(null), CLASSIC_MINIME_PACK);
  assertEquals(parseOrgMinimePack({}), CLASSIC_MINIME_PACK);
  assertEquals(parseOrgMinimePack({ pack: "other" }), CLASSIC_MINIME_PACK);
  assertEquals(parseOrgMinimePack({ pack: "lilo" }), LILO_MINIME_PACK);
  assertEquals(parseOrgMinimePack({ pack: "classic" }), CLASSIC_MINIME_PACK);
});

Deno.test("לילו maps the requested skills to shipped JPEG paths", () => {
  const root = "/brand/minime-packs/lilo";
  const expect = (slug: string, path: string) =>
    assertStrictEquals(minimePackPortraitUrl(LILO_MINIME_PACK, slug), path);

  expect("marketing_manager", `${root}/marketing_manager.jpg`);
  expect("campaigner", `${root}/campaigner.jpg`);
  expect("web_builder", `${root}/web_builder.jpg`);
  expect("automator", `${root}/automator.jpg`);
  expect("creative_direct", `${root}/creative_direct.jpg`);
  expect("creative_studio", `${root}/creative_direct.jpg`);
  expect("copywriter", `${root}/copywriter.jpg`);
  expect("cfo", `${root}/cfo.jpg`);
  assertStrictEquals(
    minimePackMeetingBotUrl(LILO_MINIME_PACK),
    `${root}/meeting_bot.jpg`,
  );
  assertEquals(minimePackPortraitUrl(LILO_MINIME_PACK, "seo"), null);
});

Deno.test("minimePackRoleSlug resolves members", () => {
  assertEquals(minimePackRoleSlug("creative_studio"), "creative_direct");
  assertEquals(minimePackRoleSlug("copywriter"), "copywriter");
});

Deno.test("orgMinimePack", async (t) => {
  await t.step("keeps the pack the owner picked", () => {
    assertEquals(
      orgMinimePack({ pack: "classic" }, "לילו"),
      CLASSIC_MINIME_PACK,
    );
    assertEquals(orgMinimePack({ pack: "lilo" }, "כרמן"), LILO_MINIME_PACK);
  });

  await t.step("defaults to לילו for an assistant named לילו", () => {
    assertEquals(orgMinimePack(null, " לילו "), LILO_MINIME_PACK);
    assertEquals(orgMinimePack({ pack: "other" }, "Lilo"), LILO_MINIME_PACK);
  });

  await t.step("defaults to classic for any other name", () => {
    assertEquals(orgMinimePack(null, "כרמן"), CLASSIC_MINIME_PACK);
    assertEquals(orgMinimePack(undefined, undefined), CLASSIC_MINIME_PACK);
  });
});

Deno.test("minimePackMainUrl", () => {
  assertEquals(
    minimePackMainUrl(LILO_MINIME_PACK),
    "/brand/minime-packs/lilo/marketing_manager.jpg",
  );
  assertEquals(minimePackMainUrl(CLASSIC_MINIME_PACK), null);
});
