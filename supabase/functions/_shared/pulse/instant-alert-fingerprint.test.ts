import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { evaluatePulseInstantAlerts } from "../pulse-instant-alerts.ts";
import { ACME, WEDNESDAY } from "./fake-alert-log.ts";
import { ALL_FINDINGS } from "./test-fixtures.ts";
import {
  connectionLostFingerprint,
  cplSpikeFingerprint,
  lostIssueKeys,
  noContactFingerprint,
} from "./instant-alert-fingerprint.ts";

Deno.test("evaluatePulseInstantAlerts", async (t) => {
  await t.step("client-level rules get deterministic fingerprints", () => {
    const rows = evaluatePulseInstantAlerts(
      [ACME],
      [],
      ALL_FINDINGS,
      WEDNESDAY.getTime(),
    );
    const byRule = Object.fromEntries(
      rows.map((row) => [row.rule_type, row.fingerprint]),
    );
    assertStrictEquals(byRule.no_contact, "no_contact:c1:missing");
    assertStrictEquals(
      byRule.connection_lost,
      "connection_lost:c1:open:source",
    );
    const again = evaluatePulseInstantAlerts(
      [ACME],
      [],
      ALL_FINDINGS,
      WEDNESDAY.getTime() + 3600e3,
    );
    assertEquals(
      again.map((row) => row.fingerprint),
      rows.map((row) => row.fingerprint),
    );
  });
});

Deno.test("noContactFingerprint", async (t) => {
  await t.step(
    "keyed by the last contact's Israel date, or missing when there is none",
    () => {
      assertStrictEquals(
        noContactFingerprint("c1", Number.NaN),
        "no_contact:c1:missing",
      );
      // 23:30 UTC on the 26th is already the 27th in Israel.
      assertStrictEquals(
        noContactFingerprint("c1", Date.parse("2026-10-26T23:30:00Z")),
        "no_contact:c1:last:2026-10-27",
      );
    },
  );
});

Deno.test("cplSpikeFingerprint", () => {
  assertStrictEquals(cplSpikeFingerprint("c1"), "cpl_spike:c1:spike");
});

Deno.test("connectionLostFingerprint", async (t) => {
  await t.step("holds each issue once, in any order of reading", () => {
    const fingerprint = connectionLostFingerprint("c1", ["b=2", "a=1", "b=2"]);
    assertStrictEquals(fingerprint, "connection_lost:c1:open:a=1,b=2");
    assertEquals(lostIssueKeys(fingerprint), ["a=1", "b=2"]);
  });

  await t.step("a comma in a campaign name does not split its key", () => {
    const fingerprint = connectionLostFingerprint("c1", ["ad=one, two"]);
    assertEquals(lostIssueKeys(fingerprint)?.length, 1);
  });

  await t.step("other findings hold no issue keys", () => {
    for (const other of [
      null,
      "cpl_spike:c1:spike",
      "connection_lost:c1:open",
    ]) {
      assertStrictEquals(lostIssueKeys(other), null);
    }
  });
});
