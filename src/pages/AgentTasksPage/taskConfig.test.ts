import { describe, expect, it } from "vitest";
import { readParallelSubtasks } from "./taskConfig";

describe("taskConfig.test.ts", () => {
  it("rejects malformed stored subtasks without falling back to the parent command", () => {
    expect(() => readParallelSubtasks([{ title: {} }])).toThrow();
    expect(readParallelSubtasks(null)).toEqual([]);
  });
});
