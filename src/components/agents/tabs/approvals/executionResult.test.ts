import { describe, expect, it, vi } from "vitest";
import { readExecutionResult } from "./executionResult";

describe("executionResult.test.ts", () => {
  it("rejects malformed approval links", () => {
    expect(
      readExecutionResult({ pr_url: { url: "x" } }).pr_url,
    ).toBeUndefined();
  });
});

it("records rejected paths without payloads and ignores normal absent values", () => {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  readExecutionResult(null);
  readExecutionResult({ pr_url: null });
  expect(warning).not.toHaveBeenCalled();

  expect(
    readExecutionResult({ pr_url: { secret: "private" } }).pr_url,
  ).toBeUndefined();

  expect(warning).toHaveBeenCalledOnce();
  expect(JSON.stringify(warning.mock.calls)).not.toContain("private");
  warning.mockRestore();
});
