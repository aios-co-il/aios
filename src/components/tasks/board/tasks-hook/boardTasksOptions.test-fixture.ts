/** Seeded options for the useBoardTasks characterization test. */
import { pick } from "./boardTasksWorld.test-fixture";

const refs = {
  presetKeyRef: { current: null },
  appliedOwnerBoardDefaultRef: { current: false },
  setFilters: () => undefined,
};

function seededFilters(r: () => number) {
  return {
    relatedKind: pick(r, ["all", "client", "lead"]),
    relatedId: pick(r, [null, "x1"]),
    period: pick(r, ["all", "week"]),
    showAllRecurring: r() < 0.5,
    extra: pick(r, [0, 1]),
  };
}

/** A full seeded option set for the hook. */
export function seededOptions(r: () => number) {
  return {
    ...refs,
    tenantId: pick(r, ["t1", "t1", "t2", null, undefined]),
    filters: seededFilters(r),
    campaignerFilter: pick(r, ["all", "mine", "mine_assigned", "c1"]),
    mineIdentity: pick(r, [
      undefined,
      { campaignerIds: ["c1", "c2"], userId: "u1" },
    ]),
    viewMode: pick(r, ["week", "chat", "month"]),
    dateRange: pick(r, [
      { start: new Date(2026, 11, 7), end: new Date(2026, 11, 13) },
      { start: new Date(2026, 11, 1), end: new Date(2026, 11, 31) },
    ]),
    crossTenantAgencyIds: pick(r, [[], ["ag9"]]),
    ownedAgencyShares: pick(r, [[], [{ agencyId: "ag1", tenantId: "t1" }]]),
    agencyIds: pick(r, [[], ["ag1", "ag2"]]),
    selectedAgency: pick(r, [null, "ag1"]),
    isViewingAs: r() < 0.3,
    viewAsUserId: pick(r, [null, undefined, "u9"]),
    boardUserId: pick(r, [null, "u1"]),
    mineIdentityReady: r() < 0.6,
  };
}

/** The same options with one seeded field changed. */
export function changedOptions(
  r: () => number,
  current: ReturnType<typeof seededOptions>,
) {
  const fresh = seededOptions(r);
  const keys = Object.keys(fresh) as Array<keyof typeof fresh>;
  const key = pick(r, keys);
  return { key, next: { ...current, [key]: fresh[key] } };
}
