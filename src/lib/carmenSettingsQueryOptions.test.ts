import { describe, expect, it } from "vitest";
import {
  CARMEN_SETTINGS_REFETCH_MS,
  carmenCollaborationQueryOptions,
} from "./carmenSettingsQueryOptions";

describe("carmenCollaborationQueryOptions", () => {
  it("refetches on mount and on an interval so other users see pack/skin changes", () => {
    expect(carmenCollaborationQueryOptions()).toEqual({
      refetchInterval: CARMEN_SETTINGS_REFETCH_MS,
      refetchOnMount: true,
    });
    expect(CARMEN_SETTINGS_REFETCH_MS).toBe(30 * 60 * 1000);
  });
});
