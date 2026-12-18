import { describe, expect, it } from "vitest";
import {
  agentTaskWriteError,
  DUPLICATE_ACTIVE_TASK_MESSAGE,
} from "./agentTaskWriteError";

describe("agentTaskWriteError", () => {
  it("explains re-enabling a duplicate of an enabled recurring task", () => {
    const error = agentTaskWriteError({
      code: "23505",
      message:
        'duplicate key value violates unique constraint "agent_tasks_recurring_dedupe_uniq"',
    });
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(DUPLICATE_ACTIVE_TASK_MESSAGE);
  });

  it("passes other errors through unchanged", () => {
    const other = {
      code: "23505",
      message:
        'duplicate key value violates unique constraint "agent_tasks_pkey"',
    };
    expect(agentTaskWriteError(other)).toBe(other);
    const rls = { code: "42501", message: "permission denied" };
    expect(agentTaskWriteError(rls)).toBe(rls);
  });
});
