import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { PulseInstantAlertCandidate } from "../pulse-instant-alerts.ts";
import { fakeSupabase, healthy, WEDNESDAY } from "./fake-alert-log.ts";
import { dedupeWindowHours, planInstantAlerts } from "./plan-instant-alerts.ts";

const OWNER_PHONE = "972501234567";
const MANAGER_PHONE = "972529999999";

/** t2 shares agency a1, the agency of client c1, with t1. */
const GRANT = {
  agency_id: "a1",
  source_tenant_id: "t2",
  accessing_tenant_id: "t1",
};

/** A campaign_exception of client c1 on campaign meta:id:1, severity 40. */
function exception(
  overrides: Partial<PulseInstantAlertCandidate> = {},
): PulseInstantAlertCandidate {
  return {
    client_id: "c1",
    client_name: "Acme",
    rule_type: "campaign_exception",
    campaign_key: "meta:id:1",
    fingerprint: "meta:id:1:חריגה:cpl:30",
    severity_score: 40,
    line: "",
    ...overrides,
  };
}

/**
 * Plans `candidates` for org t1 at WEDNESDAY, owner and manager on each;
 * client c1 is of agency a1.
 */
function plan(
  candidates: Array<PulseInstantAlertCandidate>,
  supabase = fakeSupabase(),
) {
  return planInstantAlerts(
    {
      supabase,
      tenantId: "t1",
      snapshots: [{ ...healthy(), agency_id: "a1" }],
    },
    candidates,
    WEDNESDAY,
    async () => [{ phone: OWNER_PHONE }, { phone: MANAGER_PHONE }],
  );
}

Deno.test("planInstantAlerts", async (t) => {
  await t.step(
    "a finding accepted earlier in the same run is not planned again",
    async () => {
      const connectionLost = exception({
        rule_type: "connection_lost",
        campaign_key: null,
        fingerprint: "connection_lost:c1:open",
        severity_score: null,
      });
      const result = await plan([
        exception(),
        exception(),
        connectionLost,
        connectionLost,
      ]);
      assertEquals(
        result.planned.map((item) => item.candidate.rule_type),
        ["campaign_exception", "connection_lost"],
      );
      assertStrictEquals(result.skipped, 2);
    },
  );

  await t.step(
    "in-run dedupe keeps clients and campaigns apart and resends a materially worse finding",
    async () => {
      const result = await plan([
        exception(),
        exception({ client_id: "c2" }),
        exception({
          campaign_key: "meta:id:2",
          fingerprint: "meta:id:2:חריגה:cpl:30",
        }),
        exception({ severity_score: 44 }),
        exception({ severity_score: 45 }),
      ]);
      assertEquals(
        result.planned.map(
          (item) =>
            `${item.candidate.client_id} ${item.candidate.campaign_key} ${item.candidate.severity_score}`,
        ),
        [
          "c1 meta:id:1 40",
          "c2 meta:id:1 40",
          "c1 meta:id:2 40",
          "c1 meta:id:1 45",
        ],
      );
      assertStrictEquals(result.skipped, 1);
    },
  );

  await t.step(
    "a logged finding is skipped for the phones it reached and a sharing org's phones are left out",
    async () => {
      const sentAt = new Date(WEDNESDAY.getTime() - 3600e3).toISOString();
      const logged = {
        client_id: "c1",
        rule_type: "campaign_exception",
        campaign_key: "meta:id:1",
        fingerprint: "meta:id:1:חריגה:cpl:30",
        severity_score: 40,
        sent_at: sentAt,
      };
      const ownLog = await plan(
        [exception()],
        fakeSupabase([
          {
            ...logged,
            tenant_id: "t1",
            recipient_phone: `${OWNER_PHONE},${MANAGER_PHONE}`,
          },
        ]),
      );
      assertEquals(ownLog, { planned: [], skipped: 1 });

      // Dedupe is per phone: a phone the logged alert did not reach is due.
      const ownerOnly = await plan(
        [exception()],
        fakeSupabase([
          { ...logged, tenant_id: "t1", recipient_phone: OWNER_PHONE },
        ]),
      );
      assertEquals(
        ownerOnly.planned.map((item) => item.recipients),
        [[MANAGER_PHONE]],
      );

      const otherOrgLog = [
        { ...logged, tenant_id: "t2", recipient_phone: OWNER_PHONE },
      ];
      const sharingOrg = await plan(
        [exception()],
        fakeSupabase(otherOrgLog, { grants: [GRANT] }),
      );
      assertEquals(
        sharingOrg.planned.map((item) => item.recipients),
        [[MANAGER_PHONE]],
      );

      const unsharedOrg = await plan([exception()], fakeSupabase(otherOrgLog));
      assertEquals(
        unsharedOrg.planned.map((item) => item.recipients),
        [[OWNER_PHONE, MANAGER_PHONE]],
      );

      const everyoneElsewhere = await plan(
        [exception()],
        fakeSupabase(
          [
            {
              ...logged,
              tenant_id: "t2",
              recipient_phone: `${OWNER_PHONE},${MANAGER_PHONE}`,
            },
          ],
          { grants: [GRANT] },
        ),
      );
      assertEquals(everyoneElsewhere, { planned: [], skipped: 1 });
    },
  );

  await t.step(
    "a planned alert is for every recipient and has reached none yet",
    async () => {
      const candidate = exception();
      const result = await plan([candidate]);
      assertEquals(result.planned, [
        { candidate, recipients: [OWNER_PHONE, MANAGER_PHONE], sentTo: [] },
      ]);
    },
  );
});

Deno.test("dedupeWindowHours", async (t) => {
  const lost = { rule_type: "connection_lost" as const };

  await t.step("a client finding keeps its rule's throttle", () => {
    assertStrictEquals(dedupeWindowHours(lost, WEDNESDAY), 7 * 24);
    assertStrictEquals(
      dedupeWindowHours({ rule_type: "no_contact" }, WEDNESDAY),
      7 * 24,
    );
  });

  await t.step(
    "a lost connection reaches back to when it was lost (AIO-342)",
    () => {
      const tenDaysAgo = new Date(
        WEDNESDAY.getTime() - 10 * 24 * 3600e3,
      ).toISOString();
      assertStrictEquals(
        dedupeWindowHours({ ...lost, open_since: tenDaysAgo }, WEDNESDAY),
        10 * 24 + 1,
      );
      // Lost an hour ago: the rule's window is already longer.
      const hourAgo = new Date(WEDNESDAY.getTime() - 3600e3).toISOString();
      assertStrictEquals(
        dedupeWindowHours({ ...lost, open_since: hourAgo }, WEDNESDAY),
        7 * 24,
      );
    },
  );
});
