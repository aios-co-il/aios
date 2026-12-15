import { assertEquals, assertThrows } from "jsr:@std/assert";

import { installOutboundGuardOutsideProduction } from "./guard-outside-production.ts";
import { PRODUCTION_PROJECT_REF } from "./production-project.ts";

Deno.test("installOutboundGuardOutsideProduction", async (t) => {
  await t.step("leaves Production unguarded", () => {
    const installed: Array<string> = [];

    const guarded = installOutboundGuardOutsideProduction(
      `https://${PRODUCTION_PROJECT_REF}.supabase.co`,
      (url) => installed.push(url),
    );

    assertEquals(guarded, false);
    assertEquals(installed, []);
  });

  await t.step("guards a branch project with its own address", () => {
    const installed: Array<string> = [];
    const staging = "https://abcdefghijklmnopqrst.supabase.co";

    const guarded = installOutboundGuardOutsideProduction(staging, (url) =>
      installed.push(url),
    );

    assertEquals(guarded, true);
    assertEquals(installed, [staging]);
  });

  await t.step("guards a look-alike of Production's address", () => {
    const installed: Array<string> = [];

    installOutboundGuardOutsideProduction(
      `http://${PRODUCTION_PROJECT_REF}.supabase.co`,
      (url) => installed.push(url),
    );

    assertEquals(installed.length, 1);
  });

  await t.step("refuses to start without SUPABASE_URL", () => {
    assertThrows(
      () => installOutboundGuardOutsideProduction(undefined, () => {}),
      Error,
      "SUPABASE_URL is not set",
    );
  });
});
