import { describe, expect, it } from "vitest";
import { readHeartbeatActions } from "./heartbeatActions";

describe("heartbeatActions.test.ts", () => {
  it("keeps only labeled actions", () => {
    expect(
      readHeartbeatActions([
        { type: "reminder_sent", task_title: "task" },
        null,
      ]),
    ).toEqual([{ type: "reminder_sent", task_title: "task" }]);
  });
});
