import { vi } from "vitest";

/** The goals the hook returns, and every mutation call the tab makes. */
const goalsDb = vi.hoisted(() => ({
  calls: [] as Array<[string, unknown]>,
  rows: [] as Array<Record<string, unknown>>,
  isLoading: false,
  creating: false,
}));

export { goalsDb };

vi.mock("@/hooks/useAgentGoals", () => ({
  useAgentGoals: (agentId: string) => {
    goalsDb.calls.push(["useAgentGoals", agentId]);
    return {
      data: goalsDb.isLoading ? undefined : goalsDb.rows,
      isLoading: goalsDb.isLoading,
    };
  },
  useAgentGoalMutations: () => ({
    create: {
      isPending: goalsDb.creating,
      mutateAsync: async (input: unknown) => {
        goalsDb.calls.push(["create", input]);
      },
    },
    update: { mutate: (p: unknown) => goalsDb.calls.push(["update", p]) },
    remove: { mutate: (id: unknown) => goalsDb.calls.push(["remove", id]) },
  }),
}));

/** Goals in every status and priority, with and without date and text. */
export const goalRows = [
  {
    id: "g1",
    title: "לידים",
    priority: "high",
    status: "active",
    target_date: "2026-12-31",
    description: "100 לידים",
  },
  {
    id: "g2",
    title: "דוחות",
    priority: "medium",
    status: "paused",
    target_date: null,
    description: null,
  },
  {
    id: "g3",
    title: "סגירה",
    priority: "low",
    status: "done",
    target_date: null,
    description: "סיום",
  },
];
