// Seeded rows for the client-follow-up-worker characterization test: clients
// with follow-up dates and markers, their campaigners, managers and profiles.
import { pick } from "../_shared/testing/seeded.ts";

const SET = "2026-12-09T08:00:00Z";

/** One seeded client row in the shape the worker selects. */
export function clientRow(
  r: () => number,
  seed: number,
  n: number,
): Record<string, unknown> {
  return {
    id: `client-${seed}-${n}`,
    tenant_id: r() < 0.1 ? null : `tenant-${n % 2}`,
    agency_id: `agency-${n % 3}`,
    name: pick(r, ["Acme", "בית קפה"]),
    status: pick(r, ["active", "active", "onboarding", "paused"]),
    follow_up_date: pick(r, [
      null,
      "2026-12-08",
      "2026-12-10",
      "2026-12-10",
      "2026-12-11",
    ]),
    follow_up_campaigner_notified_at: r() < 0.6 ? null : SET,
    follow_up_manager_notified_at: r() < 0.6 ? null : SET,
  };
}

/** client_team rows with their embedded campaigner. */
export function teamRows(r: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: pick(r, [0, 1, 2, 3]) }, (_, n) => ({
    campaigner_id: `camp-${n}`,
    campaigners:
      r() < 0.1
        ? null
        : {
            id: `camp-${n}`,
            full_name: pick(r, ["Dana", "", null, "Yossi"]),
            phone: pick(r, [
              "0501234567",
              " 0501234567 ",
              "0529999999",
              "",
              null,
            ]),
            active: r() < 0.85,
          },
  }));
}

/** user_roles rows, for the owner query or the team-manager query. */
export function roleRows(
  r: () => number,
  teamManagers: boolean,
): Array<Record<string, unknown>> {
  return Array.from({ length: pick(r, [0, 1, 2]) }, () => ({
    user_id: pick(r, ["user-1", "user-2", "user-3"]),
    role: teamManagers ? "team_manager" : pick(r, ["owner", "agency_owner"]),
  }));
}

/** user_managed_agencies rows. */
export function managedRows(r: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: pick(r, [0, 1, 2]) }, () => ({
    user_id: pick(r, ["user-2", "user-3", "user-4"]),
  }));
}

/** profiles rows for the manager ids asked for. */
export function profileRows(r: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: pick(r, [0, 1, 2, 3]) }, (_, n) => ({
    id: `user-${n + 1}`,
    full_name: pick(r, ["Avi", "", null]),
    phone: pick(r, ["0541111111", "0541111111", "0542222222", "", null]),
  }));
}
