import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  TASK_PERIOD_OPTIONS,
  buildMineAssignmentOrFilter,
  buildMineQueueOrFilter,
  chunkIds,
  defaultTaskFilters,
  filterTasksByCampaignerBoardFilter,
  filterTasksByRelatedEntity,
  filterTasksForBoardUserPreview,
  hasTasksFilterPreset,
  isMineQueueFilter,
  matchesMineQueueTask,
  parseTasksFilterPreset,
  readTasksFilterPreset,
  resolveMineTaskAssignee,
  resolveTaskPeriodStart,
  serializeTasksFilterPreset,
  taskCollaboratorCampaignerIds,
  taskMatchesActivityPeriod,
  taskTouchesCampaigner,
  tasksFilterPresetKey,
  writeTasksFilterPreset,
  type MineTaskIdentity,
  type TaskPeriodFilter,
  type TaskRelatedKind,
} from "./taskFilters";

const TASKS = [
  {
    id: "t1",
    campaigner_id: "c1",
    created_by: "u1",
    client_id: "cl1",
    created_at: "2026-12-10T08:00:00Z",
  },
  {
    id: "t2",
    campaigner_id: "c2",
    created_by: "u2",
    lead_id: "l1",
    created_at: "2026-11-20T08:00:00Z",
  },
  {
    id: "t3",
    sales_person_id: "s1",
    created_by: "u2",
    created_at: "2026-09-01T08:00:00Z",
  },
  {
    id: "t4",
    campaigner_id: null,
    created_by: "u1",
    task_collaborators: [{ campaigner_id: "c1" }, { campaigner_id: null }],
  },
  {
    id: "t5",
    campaigner_id: "c3",
    created_by: "u3",
    collaborator_for_me: true,
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "t6",
    campaigner_id: "c2",
    created_by: "u1",
    task_collaborators: [{ campaigner_id: "c2" }],
  },
];
const IDENTITIES: Array<MineTaskIdentity | null> = [
  null,
  {
    ...resolveMineTaskAssignee({ campaignerId: "c1", userId: "u1" }),
    campaignerIds: ["c1"],
    userId: "u1",
  },
  {
    ...resolveMineTaskAssignee({ salesPersonId: "s1", userId: "u2" }),
    campaignerIds: [],
    userId: "u2",
  },
  {
    ...resolveMineTaskAssignee({ userId: "u3" }),
    campaignerIds: [],
    userId: "u3",
  },
  { ...resolveMineTaskAssignee({}), campaignerIds: ["c2", "c3"], userId: "u9" },
];
const FILTERS = ["all", "mine", "mine_assigned", "c1", "c2", "nobody"];
const PERIODS: Array<TaskPeriodFilter> = [
  "all",
  "week",
  "month",
  "quarter",
  "year",
];
const RELATED: Array<[TaskRelatedKind, string | undefined]> = [
  ["all", undefined],
  ["none", undefined],
  ["client", "cl1"],
  ["lead", "l1"],
  ["client", undefined],
];
const PRESETS = [
  null,
  {},
  { period: "month", openClosed: "done", campaignerId: "c1" },
  {
    period: "bogus",
    relatedKind: "lead",
    relatedId: "l1",
    relatedLabel: "Lead",
  },
  { clientId: "none" },
  { clientId: "cl1" },
  { showAllRecurring: true, openClosed: "nope" },
];

describe("taskFilters characterization", () => {
  it("keeps every filter, preset and query result", () => {
    const now = new Date("2026-12-11T10:00:00Z");
    const out: Array<unknown> = [
      TASK_PERIOD_OPTIONS,
      defaultTaskFilters,
      chunkIds(Array.from({ length: 170 }, (_, i) => `id${i}`)).map(
        (c) => c.length,
      ),
    ];
    for (const filter of FILTERS) {
      out.push(isMineQueueFilter(filter));
      for (const mine of IDENTITIES) {
        out.push(ids(filterTasksByCampaignerBoardFilter(TASKS, filter, mine)));
        out.push(ids(filterTasksForBoardUserPreview(TASKS, filter, mine)));
      }
    }
    for (const mine of IDENTITIES) {
      if (!mine) {
        continue;
      }
      out.push(
        buildMineAssignmentOrFilter(mine),
        buildMineQueueOrFilter(mine, "mine"),
        buildMineQueueOrFilter(mine, "mine_assigned"),
      );
      for (const task of TASKS) {
        out.push(
          matchesMineQueueTask(task, mine, "mine"),
          matchesMineQueueTask(task, mine, "mine_assigned"),
        );
      }
    }
    for (const task of TASKS) {
      out.push(
        taskCollaboratorCampaignerIds(task),
        taskTouchesCampaigner(task, "c1"),
        taskTouchesCampaigner(task, "c2"),
      );
    }
    for (const period of PERIODS) {
      const since = resolveTaskPeriodStart(period, now);
      out.push(
        since?.toISOString() ?? null,
        TASKS.map((t) => taskMatchesActivityPeriod(t, since)),
      );
    }
    for (const [kind, id] of RELATED) {
      out.push(ids(filterTasksByRelatedEntity(TASKS, kind, id)));
    }
    for (const preset of PRESETS) {
      const parsed = parseTasksFilterPreset(preset);
      out.push(parsed, serializeTasksFilterPreset(parsed));
    }
    localStorage.clear();
    out.push(
      tasksFilterPresetKey("u1"),
      hasTasksFilterPreset("u1"),
      readTasksFilterPreset("u1"),
    );
    writeTasksFilterPreset("u1", {
      ...defaultTaskFilters,
      period: "week",
      campaignerId: "c2",
    });
    out.push(
      hasTasksFilterPreset("u1"),
      readTasksFilterPreset("u1"),
      hasTasksFilterPreset(null),
    );
    localStorage.setItem(tasksFilterPresetKey("u2"), "{not json");
    out.push(readTasksFilterPreset("u2"));

    expect(
      createHash("sha256").update(JSON.stringify(out)).digest("hex"),
    ).toMatchSnapshot();
  });
});

/** The ids of the tasks a filter kept. */
function ids(tasks: Array<{ id: string }>): Array<string> {
  return tasks.map((t) => t.id);
}
