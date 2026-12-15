import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { keptDigest, type PulseRun } from "./remember-pulse.ts";

const db = createClient<Database>("http://localhost:54321", "test-key");

function recorder() {
  const saved: Array<{ userId: string; kind: string }> = [];
  const remember = (_db: unknown, item: { userId: string; kind: string }) => {
    saved.push(item);
    return Promise.resolve(true);
  };
  return { saved, remember: remember as never };
}

const snapshot = {
  client_id: "c1",
  client_name: "לקוח",
  status: "ok",
} as unknown as PulseRun["snapshots"][number];

Deno.test("keptDigest", async (t) => {
  await t.step("saves the digest once per recipient with a login", async () => {
    const { saved, remember } = recorder();
    const report = {
      recipients: [{ user_id: "u1" }, { user_id: "u1" }, {}, { user_id: "u2" }],
    };
    const pulse: PulseRun = {
      snapshots: [snapshot],
      dashboardUrl: "https://aios.test/pulse",
      criticalIssues: [],
      fullOrg: true,
    };
    const digest = await keptDigest(db, "t1", report, pulse, remember);
    assertEquals(digest.length > 0, true);
    assertEquals(
      saved.map((item) => [item.userId, item.kind]),
      [
        ["u1", "pulse"],
        ["u2", "pulse"],
      ],
    );
  });

  await t.step(
    "a preview, one-campaigner or empty run saves nothing",
    async () => {
      const { saved, remember } = recorder();
      const report = { recipients: [{ user_id: "u1" }] };
      const base = { dashboardUrl: "u", criticalIssues: [] };
      await keptDigest(
        db,
        "t1",
        report,
        { ...base, snapshots: [snapshot], fullOrg: false },
        remember,
      );
      await keptDigest(
        db,
        "t1",
        report,
        { ...base, snapshots: [], fullOrg: true },
        remember,
      );
      assertEquals(saved, []);
    },
  );
});
