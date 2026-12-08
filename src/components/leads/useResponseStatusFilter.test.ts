import { act, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { useResponseStatusFilter } from "./useResponseStatusFilter";

const statuses = [{ status_key: "not_relevant", label: "לא רלוונטי" }];

describe("useResponseStatusFilter", () => {
  test("hides not-relevant leads by default and shows them on request", () => {
    const { result } = renderHook(() => useResponseStatusFilter(statuses));
    expect(result.current.effective).toStrictEqual({
      selected: ["not_relevant"],
      mode: "hide",
    });
    expect(result.current.isActive).toBe(false);

    act(() => result.current.applyPreset({ showNotRelevant: true }));
    expect(result.current.effective).toStrictEqual({
      selected: [],
      mode: "show",
    });
    expect(result.current.isActive).toBe(true);
  });

  test("reads a legacy single-status preset and resets", () => {
    const { result } = renderHook(() => useResponseStatusFilter(statuses));
    act(() => result.current.applyPreset({ responseStatus: "in_progress" }));
    expect(result.current.fields.responseStatus).toStrictEqual(["in_progress"]);

    act(() => result.current.reset());
    expect(result.current.fields).toStrictEqual({
      responseStatus: [],
      responseStatusFilterMode: "show",
      showNotRelevant: false,
    });
  });
});
