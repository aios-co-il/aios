// autowrite.ts and reported contacts; beside autowrite.test.ts, which is at
// its max-lines limit.
import { assertEquals } from "jsr:@std/assert@1";
import { resolveManagerSettings } from "../../_shared/manager-round/settings.ts";
import { deps } from "../tests/fakes.ts";
import { finding, rules, TENANT, world } from "../tests/fake-world.ts";
import { writeOwnDrafts } from "./autowrite.ts";
import { draft, evidence, NOTIFY, reportedCall } from "./draft-fixtures.ts";

/** A team-mode run with card_write on. */
const teamRun = {
  tenantId: TENANT,
  settings: resolveManagerSettings(
    rules({
      mode: "team",
      notify_since: NOTIFY,
      kinds: {
        card_stale_group: { card_write: true, notify_since: NOTIFY },
      },
    }),
  ),
  floors: { card_stale_group: "2026-10-02T00:00:00Z" },
  dryRun: false,
  settingsChanged: () => Promise.resolve(false),
};

Deno.test("writeOwnDrafts and reported contacts", async (t) => {
  await t.step(
    "a draft holding a reported call is written, without the contact",
    async () => {
      const called = finding({
        kind: "card_stale_group",
        client_id: "c1",
        source_event_at: "2026-10-31T10:00:00Z",
        evidence: {
          ...evidence,
          card_draft: { ...draft, contact: reportedCall },
        },
      });
      const w = world({ findings: [called] });
      const report = await writeOwnDrafts(deps(w), teamRun);
      assertEquals([report?.written, report?.failed], [1, 0]);
      assertEquals(
        w.cardEntries.map((e) => [e.source, e.countsAsContact]),
        [["group_digest", false]],
      );
      assertEquals(w.findings[0].status, "resolved");
    },
  );

  await t.step(
    "drafts of older rules never crowd out one Carmen may write",
    async () => {
      const writable = finding({
        id: "f-writable",
        kind: "card_stale_group",
        client_id: "c1",
        source_event_at: "2026-10-31T10:00:00Z",
        evidence,
      });
      const older = Array.from({ length: 60 }, (_, i) => ({
        ...writable,
        id: `f-old-${i}`,
        evidence: { card_draft: draft },
      }));
      const w = world({ findings: [...older, writable] });
      const report = await writeOwnDrafts(deps(w), teamRun);
      assertEquals(report?.finding_ids, ["f-writable"]);
    },
  );
});
