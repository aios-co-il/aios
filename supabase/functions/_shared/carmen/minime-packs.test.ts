import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
  ZUMI_MINIME_PACK,
  personaMinimePack,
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
  assertEquals(parseOrgMinimePack({ pack: "zumi" }), ZUMI_MINIME_PACK);
});

Deno.test("לילו maps all eleven roles to their shipped portraits", () => {
  const root = "/brand/minime-packs/lilo";
  const expect = (slug: string, path: string) =>
    assertStrictEquals(minimePackPortraitUrl(LILO_MINIME_PACK, slug), path);

  expect("marketing_manager", `${root}/marketing_manager.webp`);
  expect("campaigner", `${root}/campaigner.webp`);
  expect("web_builder", `${root}/web_builder.webp`);
  expect("automator", `${root}/automator.webp`);
  expect("creative_direct", `${root}/creative_direct.webp`);
  expect("creative_studio", `${root}/creative_direct.webp`);
  expect("copywriter", `${root}/copywriter.webp`);
  expect("cfo", `${root}/cfo.webp`);
  assertStrictEquals(
    minimePackMeetingBotUrl(LILO_MINIME_PACK),
    `${root}/meeting_bot.jpg`,
  );
  expect("seo", `${root}/seo.webp`);
  expect("analyst", `${root}/analyst.webp`);
  expect("video_director", `${root}/video_director.webp`);
  expect("video_editor", `${root}/video_editor.webp`);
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

  await t.step("defaults to זומי for an assistant named זומי", () => {
    assertEquals(orgMinimePack(null, "זומי"), ZUMI_MINIME_PACK);
    assertEquals(orgMinimePack({ pack: "other" }, "Zumi"), ZUMI_MINIME_PACK);
    assertEquals(orgMinimePack({ pack: "lilo" }, "זומי"), LILO_MINIME_PACK);
  });

  await t.step("defaults to classic for any other name", () => {
    assertEquals(orgMinimePack(null, "כרמן"), CLASSIC_MINIME_PACK);
    assertEquals(orgMinimePack(undefined, undefined), CLASSIC_MINIME_PACK);
  });
});

Deno.test("minimePackMainUrl", () => {
  assertEquals(
    minimePackMainUrl(LILO_MINIME_PACK),
    "/brand/minime-packs/lilo/marketing_manager.webp",
  );
  assertEquals(
    minimePackMainUrl(ZUMI_MINIME_PACK),
    "/brand/minime-packs/zumi/zumi.webp",
  );
  assertEquals(minimePackMainUrl(CLASSIC_MINIME_PACK), null);
});

Deno.test("every זומי skin and his meeting tile show him", () => {
  assertEquals(
    minimePackPortraitUrl(ZUMI_MINIME_PACK, "seo"),
    "/brand/minime-packs/zumi/zumi.webp",
  );
  assertEquals(
    minimePackMeetingBotUrl(ZUMI_MINIME_PACK),
    "/brand/minime-packs/zumi/meeting_bot.jpg",
  );
});

Deno.test("personaMinimePack", async (t) => {
  await t.step(
    "draws לילו with her pack, and Carmen and the Mini Me with the built-in art",
    () => {
      assertEquals(personaMinimePack("lilo"), LILO_MINIME_PACK);
      assertEquals(personaMinimePack("zumi"), ZUMI_MINIME_PACK);
      assertEquals(personaMinimePack("carmen"), CLASSIC_MINIME_PACK);
      assertEquals(personaMinimePack("minime"), CLASSIC_MINIME_PACK);
    },
  );

  await t.step(
    "keeps the org's pack for AIOS, a created character or no pick",
    () => {
      assertEquals(personaMinimePack("aios"), null);
      assertEquals(personaMinimePack(null), null);
      assertEquals(personaMinimePack(undefined), null);
    },
  );
});
