/**
 * Characterization test for buildCrmAlertRows: seeded clients, comm logs and SEO
 * history through the pure row builder, with every output row hashed into one digest.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { buildCrmAlertRows } from "./buildAlertRows";
import {
  mulberry32,
  seededClients,
  seededCommLogs,
  seededSeoUpdates,
} from "./buildAlertRows.characterization.test-fixture";

const RUNS = Number(process.env.CRM_ALERT_RUNS ?? 800);
const DIGEST =
  "ae1192f87f64139d37b2118326f93582de4dcba75e9bdd9b2f779cb758208763";

describe("buildCrmAlertRows (characterization)", () => {
  it(`matches the develop digest across ${RUNS} seeded inputs`, () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));
    const parts: Array<string> = [];
    for (let seed = 0; seed < RUNS; seed++) {
      const r = mulberry32(seed);
      const clients = seededClients(r, 3 + Math.floor(r() * 8));
      const comm = seededCommLogs(r, clients);
      const seo = seededSeoUpdates(r, clients);
      const rows = buildCrmAlertRows(clients, comm, seo);
      parts.push(
        rows
          .map(
            (row) =>
              `${row.id}:${row.score}:${row.overallStatus}:${row.flags.join(",")}`,
          )
          .join("|"),
      );
    }
    vi.useRealTimers();
    const digest = createHash("sha256").update(parts.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
